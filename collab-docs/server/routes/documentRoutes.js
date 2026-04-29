const router = require('express').Router();
const ctrl = require('../controllers/documentController');
const { protect, optionalAuth } = require('../middleware/auth');

router.get('/',                          protect,       ctrl.listDocuments);
router.post('/',                         protect,       ctrl.createDocument);
router.get('/:id',                       optionalAuth,  ctrl.getDocument);
router.put('/:id',                       protect,       ctrl.updateDocument);
router.delete('/:id',                    protect,       ctrl.deleteDocument);

// Collaborators
router.post('/:id/collaborators',        protect,       ctrl.addCollaborator);
router.delete('/:id/collaborators/:userId', protect,    ctrl.removeCollaborator);

// Sharing
router.post('/:id/share',               protect,       ctrl.generateShareLink);
router.delete('/:id/share',             protect,       ctrl.revokeShareLink);

// Versions
router.get('/:id/versions',             protect,       ctrl.getVersions);
router.post('/:id/versions/:revision/restore', protect, ctrl.restoreVersion);

// Comments
router.post('/:id/comments',            protect,       ctrl.addComment);
router.put('/:id/comments/:commentId/resolve', protect, ctrl.resolveComment);

// Star
router.post('/:id/star',                protect,       ctrl.toggleStar);

module.exports = router;
