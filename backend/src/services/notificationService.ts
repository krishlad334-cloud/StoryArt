import { Types } from 'mongoose';
import { Notification, INotification } from '../models/Notification';
import { emitToUser } from '../sockets';
import { escapeHtml } from '../utils/sanitize';
import { sendEmail, wrapStoryArtEmail } from './emailService';

export interface DispatchNotificationInput {
  userId: Types.ObjectId | string;
  type: INotification['type'];
  title: string;
  message: string;
  link?: string;
  emailTo?: string;
  emailSubject?: string;
  emailBodyHtml?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  metadata?: Record<string, unknown>;
}

export const dispatchNotification = async (
  input: DispatchNotificationInput
): Promise<INotification> => {
  const notification = await Notification.create({
    user: new Types.ObjectId(input.userId),
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link,
    emailStatus: input.emailTo ? 'pending' : 'skipped',
    metadata: input.metadata,
  });

  emitToUser(String(input.userId), 'notification:new', {
    _id: notification._id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    link: notification.link,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
  });

  if (input.emailTo && input.emailSubject && input.emailBodyHtml) {
    // Non-blocking background email dispatch
    setImmediate(async () => {
      try {
        const html = wrapStoryArtEmail(
          escapeHtml(input.title),
          input.emailBodyHtml || `<p>${escapeHtml(input.message)}</p>`,
          input.ctaLabel && input.ctaUrl
            ? { label: escapeHtml(input.ctaLabel), url: input.ctaUrl }
            : undefined
        );
        const result = await sendEmail({
          to: input.emailTo!,
          subject: input.emailSubject!,
          html,
          text: input.message,
        });
        await Notification.findByIdAndUpdate(notification._id, {
          $set: { emailStatus: result.status },
        }).catch(() => undefined);
      } catch {
        await Notification.findByIdAndUpdate(notification._id, {
          $set: { emailStatus: 'failed' },
        }).catch(() => undefined);
      }
    });
  }

  return notification;
};
