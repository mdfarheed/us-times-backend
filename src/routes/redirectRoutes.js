const router = require('express').Router();
const c = require('../controllers/redirectController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { uploadCsv } = require('../middleware/uploadMiddleware');
const { ROLES } = require('../constants');
const v = require('../validators/seoValidator');

router.use(protect, authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR));
router.get('/', c.list);
router.post('/', validate(v.redirectSchema), c.create);
router.post('/import', uploadCsv, c.importCsv);
router.put('/:id', validate(v.redirectUpdateSchema), c.update);
router.delete('/:id', c.remove);

module.exports = router;
