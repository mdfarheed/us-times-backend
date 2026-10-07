const router = require('express').Router();
const c = require('../controllers/tagController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');
const v = require('../validators/tagValidator');

router.use(protect);
router.get('/', c.list);
router.post('/', validate(v.createTagSchema), c.create);
router.put('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR), validate(v.updateTagSchema), c.update);
router.delete('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR), c.remove);

module.exports = router;
