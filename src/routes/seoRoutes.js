const router = require('express').Router();
const c = require('../controllers/seoController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');
const v = require('../validators/seoValidator');

router.use(protect);
router.get('/audit', authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR), c.audit);
router.get('/audit-log', authorize(ROLES.SUPER_ADMIN, ROLES.EDITOR), c.auditLog);
router.get('/settings', authorize(ROLES.SUPER_ADMIN), c.getSettings);
router.put('/settings', authorize(ROLES.SUPER_ADMIN), validate(v.settingsSchema), c.updateSettings);

module.exports = router;
