import { Router } from "express";
import UserController from '../controllers/user.controller';
import AuthMiddleware from '../middlewares/authenticate.middleware';
import { requireRole, selfOrAdmin, ROLES } from '../middlewares/authorize.middleware';
import { updatePassLimiter } from '../middlewares/rateLimit.middleware';

const userRouter = Router()
const userController = new UserController()

userRouter.post('/', AuthMiddleware.autetication, requireRole(ROLES.ADMIN), userController.createUser.bind(userController))
userRouter.get('/', AuthMiddleware.autetication, requireRole(ROLES.ADMIN), userController.getUsers.bind(userController))
userRouter.get('/:uuid', AuthMiddleware.autetication, selfOrAdmin(), userController.getUser.bind(userController))
userRouter.post('/update/:uuid', AuthMiddleware.autetication, selfOrAdmin(), userController.updateUser.bind(userController))
userRouter.post('/updatePass/:uuid', AuthMiddleware.autetication, selfOrAdmin(), updatePassLimiter, userController.updatePass.bind(userController))

export default userRouter