const router = require('express').Router();
const c = require('../controllers/postController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');
const v = require('../validators/postValidator');

router.use(protect);
router.get('/', c.list);
router.get('/stats', c.stats);
router.get('/link-search', c.linkSearch);
router.post('/', validate(v.createPostSchema), c.create);
router.post('/bulk', authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR), validate(v.bulkSchema), c.bulk);
router.get('/:id', c.getOne);
router.put('/:id', validate(v.updatePostSchema), c.update);
router.patch('/:id/status', validate(v.statusSchema), c.changeStatus);
router.delete('/:id', c.remove);
router.get('/:id/revisions', c.revisions);
router.post('/:id/revisions/:revId/restore', c.restore);

module.exports = router;
