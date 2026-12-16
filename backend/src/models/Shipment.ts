import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IShipmentEvent {
  status: string;
  location: string;
  description: string;
  timestamp: Date;
}

export interface IShipment extends Document {
  order: Types.ObjectId;
  courierName: string;
  awbNumber?: string;
  shiprocketOrderId?: string;
  shiprocketShipmentId?: string;
  labelUrl?: string;
  trackingUrl?: string;
  currentStatus: string;
  estimatedDelivery?: Date;
  weightGrams: number;
  dimensionsCm: {
    length: number;
    width: number;
    height: number;
  };
  trackingHistory: IShipmentEvent[];
  createdAt: Date;
  updatedAt: Date;
}

const shipmentSchema = new Schema<IShipment>(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    courierName: { type: String, default: 'Delhivery Art Express' },
    awbNumber: { type: String, sparse: true, index: true },
    shiprocketOrderId: { type: String },
    shiprocketShipmentId: { type: String },
    labelUrl: { type: String },
    trackingUrl: { type: String },
    currentStatus: { type: String, default: 'created', index: true },
    estimatedDelivery: { type: Date },
    weightGrams: { type: Number, default: 1200 },
    dimensionsCm: {
      length: { type: Number, default: 50 },
      width: { type: Number, default: 40 },
      height: { type: Number, default: 8 },
    },
    trackingHistory: {
      type: [
        {
          status: { type: String, required: true },
          location: { type: String, default: '' },
          description: { type: String, default: '' },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true, collection: 'shipments' }
);

export const Shipment = mongoose.model<IShipment>('Shipment', shipmentSchema);
