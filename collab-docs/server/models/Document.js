const mongoose = require('mongoose');

// ── Operation (for OT log) ────────────────────────────────────────────────────
const operationSchema = new mongoose.Schema({
  type:       { type: String, enum: ['insert', 'delete', 'retain', 'format'], required: true },
  position:   { type: Number, required: true },
  content:    { type: String, default: '' },
  length:     { type: Number, default: 0 },
  attributes: { type: Map, of: mongoose.Schema.Types.Mixed },
  userId:     { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName:   { type: String },
  revision:   { type: Number, required: true },
  timestamp:  { type: Date, default: Date.now },
});

// ── Version snapshot ──────────────────────────────────────────────────────────
const versionSchema = new mongoose.Schema({
  revision:  { type: Number, required: true },
  content:   { type: Object, required: true },  // Quill Delta
  savedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  savedByName: { type: String },
  savedAt:   { type: Date, default: Date.now },
  label:     { type: String, default: '' },       // optional name like "Draft v2"
});

// ── Collaborator permission ────────────────────────────────────────────────────
const collaboratorSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  permission: { type: String, enum: ['viewer', 'editor', 'owner'], default: 'editor' },
  addedAt:    { type: Date, default: Date.now },
  addedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
});

// ── Comment ────────────────────────────────────────────────────────────────────
const commentSchema = new mongoose.Schema({
  author:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  authorName:{ type: String },
  content:   { type: String, required: true, maxlength: 2000 },
  range:     { index: Number, length: Number },  // text selection range
  resolved:  { type: Boolean, default: false },
  replies:   [{
    author:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName:{ type: String },
    content:   { type: String },
    createdAt: { type: Date, default: Date.now },
  }],
  createdAt: { type: Date, default: Date.now },
});

// ── Main Document ─────────────────────────────────────────────────────────────
const documentSchema = new mongoose.Schema({
  title:       { type: String, default: 'Untitled Document', maxlength: 300 },
  content:     { type: Object, default: { ops: [{ insert: '\n' }] } }, // Quill Delta
  plainText:   { type: String, default: '' },  // for search
  owner:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  collaborators: [collaboratorSchema],
  comments:    [commentSchema],
  versions:    [versionSchema],
  operations:  [operationSchema],  // recent OT log (capped)
  revision:    { type: Number, default: 0 },
  isPublic:    { type: Boolean, default: false },
  shareToken:  { type: String, default: null, unique: true, sparse: true },
  sharePermission: { type: String, enum: ['viewer', 'editor'], default: 'viewer' },
  starred:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  wordCount:   { type: Number, default: 0 },
  lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  lastEditedByName: { type: String },
  archivedBy:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });

documentSchema.index({ owner: 1, updatedAt: -1 });
documentSchema.index({ 'collaborators.user': 1 });
documentSchema.index({ shareToken: 1 });
documentSchema.index({ plainText: 'text', title: 'text' });

// Keep only last 50 operations in the log
documentSchema.pre('save', function(next) {
  if (this.operations.length > 50) {
    this.operations = this.operations.slice(-50);
  }
  // Keep only last 30 versions
  if (this.versions.length > 30) {
    this.versions = this.versions.slice(-30);
  }
  next();
});

module.exports = mongoose.model('Document', documentSchema);
