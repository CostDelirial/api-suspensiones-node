import CatPuestoController from '../controllers/catPuesto.controller';
import AuthMiddleware from '../middlewares/authenticate.middleware';
import { Router } from "express";

const catPuestoRouter = Router()
const catPuestoController = new CatPuestoController()

catPuestoRouter.post('/', AuthMiddleware.autetication, catPuestoController.createCatPuesto.bind(catPuestoController))
catPuestoRouter.get('/', AuthMiddleware.autetication, catPuestoController.getCatPuestos.bind(catPuestoController))
catPuestoRouter.post('/update/:uuid', AuthMiddleware.autetication, catPuestoController.updateCatPuesto.bind(catPuestoController))

export default catPuestoRouter;
