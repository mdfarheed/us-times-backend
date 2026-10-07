const router = require('express').Router();
const c = require('../controllers/mediaController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { uploadSingle } = require('../middleware/uploadMiddleware');
const { ROLES } = require('../constants');

router.use(protect);
router.get('/', c.list);
router.post('/upload', uploadSingle, c.upload);
router.patch('/:id', c.update);
router.delete('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR), c.remove);

module.exports = router;
