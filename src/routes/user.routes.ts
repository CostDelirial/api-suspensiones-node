import { Router } from "express";
import UserController from '../controllers/user.controller';
import AuthMiddleware from '../middlewares/authenticate.middleware';

const userRouter = Router()
const userController = new UserController()

userRouter.post('/', AuthMiddleware.autetication, userController.createUser.bind(userController))
userRouter.get('/', AuthMiddleware.autetication, userController.getUsers.bind(userController))
userRouter.get('/:uuid', AuthMiddleware.autetication, userController.getUser.bind(userController))
userRouter.post('/update/:uuid', AuthMiddleware.autetication, userController.updateUser.bind(userController))
userRouter.post('/updatePass/:uuid', AuthMiddleware.autetication, userController.updatePass.bind(userController))

export default userRouter