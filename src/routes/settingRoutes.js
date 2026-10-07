const router = require('express').Router();
const c = require('../controllers/settingController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');
const { settingsSchema } = require('../validators/seoValidator');

router.use(protect);
router.get('/', c.get);
router.put('/', authorize(ROLES.SUPER_ADMIN), validate(settingsSchema), c.update);

module.exports = router;
