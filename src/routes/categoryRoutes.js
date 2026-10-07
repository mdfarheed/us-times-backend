const router = require('express').Router();
const c = require('../controllers/categoryController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');
const v = require('../validators/categoryValidator');

router.use(protect);
router.get('/', c.tree);
router.use(authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR));
router.post('/', validate(v.createCategorySchema), c.create);
router.patch('/reorder', validate(v.reorderSchema), c.reorder);
router.put('/:id', validate(v.updateCategorySchema), c.update);
router.patch('/:id/move', validate(v.moveCategorySchema), c.move);
router.delete('/:id', c.remove);

module.exports = router;
