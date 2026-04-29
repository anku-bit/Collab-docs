const asyncHandler = require('express-async-handler');
const { v4: uuidv4 } = require('uuid');
const Document = require('../models/Document');
const User = require('../models/User');

// helper – check if user has access
const getPermission = (doc, userId) => {
  if (doc.owner.toString() === userId.toString()) return 'owner';
  const collab = doc.collaborators.find(c => c.user.toString() === userId.toString());
  if (collab) return collab.permission;
  if (doc.isPublic) return doc.sharePermission;
  return null;
};

// ── List ──────────────────────────────────────────────────────────────────────
exports.listDocuments = asyncHandler(async (req, res) => {
  const uid = req.user._id;
  const { search, filter = 'all', sort = 'updated' } = req.query;

  let query;
  if (filter === 'owned')   query = { owner: uid };
  else if (filter === 'shared') query = { 'collaborators.user': uid };
  else if (filter === 'starred') query = { starred: uid };
  else query = { $or: [{ owner: uid }, { 'collaborators.user': uid }] };

  if (search) query.$text = { $search: search };

  const sortOpts = sort === 'title' ? { title: 1 } : { updatedAt: -1 };

  const docs = await Document.find(query)
    .sort(sortOpts)
    .limit(50)
    .select('title owner collaborators updatedAt createdAt isPublic wordCount starred lastEditedByName revision')
    .populate('owner', 'name color');

  res.json({ documents: docs });
});

// ── Create ────────────────────────────────────────────────────────────────────
exports.createDocument = asyncHandler(async (req, res) => {
  const { title = 'Untitled Document' } = req.body;
  const doc = await Document.create({
    title,
    owner: req.user._id,
    content: { ops: [{ insert: '\n' }] },
  });
  res.status(201).json({ document: doc });
});

// ── Get one ───────────────────────────────────────────────────────────────────
exports.getDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id)
    .populate('owner', 'name color email')
    .populate('collaborators.user', 'name color email')
    .populate('comments.author', 'name color');

  if (!doc) return res.status(404).json({ message: 'Document not found' });

  // Check by share token
  if (req.query.token) {
    if (doc.shareToken !== req.query.token)
      return res.status(403).json({ message: 'Invalid share link' });
    return res.json({ document: doc, permission: doc.sharePermission });
  }

  if (!req.user) return res.status(401).json({ message: 'Authentication required' });

  const perm = getPermission(doc, req.user._id);
  if (!perm) return res.status(403).json({ message: 'Access denied' });

  res.json({ document: doc, permission: perm });
});

// ── Update meta (title, etc.) ─────────────────────────────────────────────────
exports.updateDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });

  const perm = getPermission(doc, req.user._id);
  if (!['owner', 'editor'].includes(perm))
    return res.status(403).json({ message: 'No edit permission' });

  const { title, isPublic, sharePermission } = req.body;
  if (title !== undefined) doc.title = title;
  if (isPublic !== undefined && perm === 'owner') doc.isPublic = isPublic;
  if (sharePermission !== undefined && perm === 'owner') doc.sharePermission = sharePermission;

  await doc.save();
  res.json({ document: doc });
});

// ── Delete ────────────────────────────────────────────────────────────────────
exports.deleteDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });
  if (doc.owner.toString() !== req.user._id.toString())
    return res.status(403).json({ message: 'Only owner can delete' });

  await doc.deleteOne();
  res.json({ message: 'Deleted' });
});

// ── Collaborators ─────────────────────────────────────────────────────────────
exports.addCollaborator = asyncHandler(async (req, res) => {
  const { email, permission = 'editor' } = req.body;
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });
  if (doc.owner.toString() !== req.user._id.toString())
    return res.status(403).json({ message: 'Only owner can share' });

  const target = await User.findOne({ email });
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (target._id.toString() === doc.owner.toString())
    return res.status(400).json({ message: 'User is already the owner' });

  const existing = doc.collaborators.findIndex(c => c.user.toString() === target._id.toString());
  if (existing >= 0) {
    doc.collaborators[existing].permission = permission;
  } else {
    doc.collaborators.push({ user: target._id, permission, addedBy: req.user._id });
  }

  await doc.save();
  await doc.populate('collaborators.user', 'name color email');
  res.json({ collaborators: doc.collaborators });
});

exports.removeCollaborator = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });

  const isOwner = doc.owner.toString() === req.user._id.toString();
  const isSelf  = req.params.userId === req.user._id.toString();
  if (!isOwner && !isSelf)
    return res.status(403).json({ message: 'Not authorized' });

  doc.collaborators = doc.collaborators.filter(c => c.user.toString() !== req.params.userId);
  await doc.save();
  res.json({ message: 'Removed' });
});

// ── Share link ────────────────────────────────────────────────────────────────
exports.generateShareLink = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });
  if (doc.owner.toString() !== req.user._id.toString())
    return res.status(403).json({ message: 'Only owner' });

  if (!doc.shareToken) doc.shareToken = uuidv4();
  doc.isPublic = true;
  await doc.save();
  res.json({ shareToken: doc.shareToken, shareUrl: `${process.env.CLIENT_URL}/doc/${doc._id}?token=${doc.shareToken}` });
});

exports.revokeShareLink = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });
  if (doc.owner.toString() !== req.user._id.toString())
    return res.status(403).json({ message: 'Only owner' });

  doc.shareToken = null;
  doc.isPublic = false;
  await doc.save();
  res.json({ message: 'Share link revoked' });
});

// ── Version history ───────────────────────────────────────────────────────────
exports.getVersions = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id).select('versions owner collaborators');
  if (!doc) return res.status(404).json({ message: 'Not found' });

  const perm = getPermission(doc, req.user._id);
  if (!perm) return res.status(403).json({ message: 'Access denied' });

  res.json({ versions: doc.versions.slice().reverse() });
});

exports.restoreVersion = asyncHandler(async (req, res) => {
  const { revision } = req.params;
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });

  const perm = getPermission(doc, req.user._id);
  if (!['owner', 'editor'].includes(perm))
    return res.status(403).json({ message: 'No edit permission' });

  const version = doc.versions.find(v => v.revision === parseInt(revision));
  if (!version) return res.status(404).json({ message: 'Version not found' });

  // Save current as a version before restoring
  doc.versions.push({
    revision: doc.revision,
    content: doc.content,
    savedBy: req.user._id,
    savedByName: req.user.name,
    label: `Before restore to v${revision}`,
  });

  doc.content = version.content;
  doc.revision += 1;
  await doc.save();

  res.json({ document: doc, message: `Restored to revision ${revision}` });
});

// ── Comments ──────────────────────────────────────────────────────────────────
exports.addComment = asyncHandler(async (req, res) => {
  const { content, range } = req.body;
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });

  const perm = getPermission(doc, req.user._id);
  if (!perm) return res.status(403).json({ message: 'Access denied' });

  doc.comments.push({
    author: req.user._id,
    authorName: req.user.name,
    content,
    range: range || null,
  });
  await doc.save();
  res.json({ comments: doc.comments });
});

exports.resolveComment = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });

  const comment = doc.comments.id(req.params.commentId);
  if (!comment) return res.status(404).json({ message: 'Comment not found' });

  comment.resolved = true;
  await doc.save();
  res.json({ comment });
});

// ── Star ──────────────────────────────────────────────────────────────────────
exports.toggleStar = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Not found' });

  const uid = req.user._id.toString();
  const idx = doc.starred.findIndex(id => id.toString() === uid);
  if (idx >= 0) doc.starred.splice(idx, 1);
  else doc.starred.push(req.user._id);

  await doc.save();
  res.json({ starred: idx < 0 });
});
