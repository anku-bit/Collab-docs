const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true, maxlength: 80 },
  email:    { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  avatar:   { type: String, default: '' },
  color:    { type: String, default: () => {
    // Assign a consistent cursor color per user
    const colors = ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c','#e67e22','#e91e63'];
    return colors[Math.floor(Math.random() * colors.length)];
  }},
  createdAt: { type: Date, default: Date.now },
  lastSeen:  { type: Date, default: Date.now },
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.matchPassword = async function(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toSafe = function() {
  const { password, ...obj } = this.toObject();
  return obj;
};

module.exports = mongoose.model('User', userSchema);
