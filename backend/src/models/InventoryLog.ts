import mongoose, { Document, Schema, Types } from 'mongoose';

export type InventoryActionType =
  | 'restock'
  | 'reservation'
  | 'confirmation'
  | 'release'
  | 'cancellation'
  | 'return'
  | 'adjustment';

export interface IInventoryLog extends Document {
  product: Types.ObjectId;
  variantId: Types.ObjectId;
  sku: string;
  actionType: InventoryActionType;
  quantityChange: number;
  previousAvailable: number;
  newAvailable: number;
  previousReserved: number;
  newReserved: number;
  order?: Types.ObjectId;
  performedBy?: Types.ObjectId;
  note: string;
  createdAt: Date;
}

const inventoryLogSchema = new Schema<IInventoryLog>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, required: true, index: true },
    sku: { type: String, required: true, index: true },
    actionType: {
      type: String,
      enum: [
        'restock',
        'reservation',
        'confirmation',
        'release',
        'cancellation',
        'return',
        'adjustment',
      ],
      required: true,
      index: true,
    },
    quantityChange: { type: Number, required: true },
    previousAvailable: { type: Number, required: true },
    newAvailable: { type: Number, required: true },
    previousReserved: { type: Number, required: true },
    newReserved: { type: Number, required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'inventoryLogs' }
);

inventoryLogSchema.index({ createdAt: -1 });

export const InventoryLog = mongoose.model<IInventoryLog>('InventoryLog', inventoryLogSchema);
