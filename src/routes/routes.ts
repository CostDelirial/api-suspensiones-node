import express from 'express'
import userRouter from './user.routes'
import authRouter from './auth.routes'
import catGerenciaRouter from './catGerencia.router'
import catSubgerenciaRouter from './catSubgerencia.router'
import catSuperintendenciaRouter from './catSuperintendencia.router'
import catPuestoRouter from './catPuesto.router'
import catRoleRouter from './catRole.router'
import catSemaforoRouter from './catSemaforo.router'
import catDuctoRouter from './catDucto.router'
import catMotivoRouter from './catMotivo.router'
import tableroRouter from './tablero.router'
import zieteRouter from './ziete.router'
import AuthMiddleware from '../middlewares/authenticate.middleware'
import { writesRequire, ROLES } from '../middlewares/authorize.middleware'

// Autenticación a nivel de módulo (el middleware es idempotente, así que la de cada ruta no repite la consulta)
const auth = AuthMiddleware.autetication
// Catálogos: todos los roles consultan, solo ADMIN crea o modifica
const soloAdminEscribe = writesRequire(ROLES.ADMIN)

const routers = express()

routers.use('/user', auth, userRouter) // permisos por ruta en user.routes.ts
routers.use('/auth', authRouter)
// Tablero: todos consultan; ADMIN y USER registran (VISITA solo lectura)
routers.use('/tablero', auth, writesRequire(ROLES.ADMIN, ROLES.USER), tableroRouter)
// Ziete: sus POST son consultas, disponibles para todos los roles
routers.use('/ziete', auth, zieteRouter)

// catalogos
routers.use('/catGerencia', auth, soloAdminEscribe, catGerenciaRouter)
routers.use('/catSubgerencia', auth, soloAdminEscribe, catSubgerenciaRouter)
routers.use('/catSuperintendencia', auth, soloAdminEscribe, catSuperintendenciaRouter)
routers.use('/catPuesto', auth, soloAdminEscribe, catPuestoRouter)
routers.use('/catRole', auth, soloAdminEscribe, catRoleRouter)
routers.use('/catSemaforo', auth, soloAdminEscribe, catSemaforoRouter)
routers.use('/catDucto', auth, soloAdminEscribe, catDuctoRouter)
routers.use('/catMotivo', auth, soloAdminEscribe, catMotivoRouter)

export default routers