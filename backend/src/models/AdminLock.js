import mongoose from 'mongoose';
export default mongoose.model('AdminLock', new mongoose.Schema({ _id: String, revision: { type: Number, default: 0 } }, { versionKey: false }));
