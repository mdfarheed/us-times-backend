const router = require('express').Router();
const c = require('../controllers/userController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');
const v = require('../validators/userValidator');

router.use(protect);
router.get('/', authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR), c.list);
router.post('/', authorize(ROLES.SUPER_ADMIN), validate(v.createUserSchema), c.create);
router.put('/:id', validate(v.updateUserSchema), c.update);
router.delete('/:id', authorize(ROLES.SUPER_ADMIN), c.remove);

module.exports = router;
