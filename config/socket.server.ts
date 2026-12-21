import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import logger from '../lib/logger';
import { resolveSession } from '../src/middlewares/authenticate.middleware';
import { env } from './env';

// setTimeout admite como máximo ~24.8 días
const MAX_TIMEOUT_MS = 2_147_483_647;

export default class SocketServer {
    private port: number;
    private httpServer: http.Server;
    public io: SocketIOServer;

    private static _instance: SocketServer;

    private constructor() {
        this.port = env.socketPort;
        this.httpServer = http.createServer();

        this.io = new SocketIOServer(this.httpServer, {
            cors: {
                origin: env.corsOrigins,
                methods: ['GET', 'POST'],
            },
        });

        // Solo clientes con sesión vigente: el front manda el JWT en `auth.token` al conectar.
        // Mismo criterio que el middleware HTTP: firma, vigencia, usuario activo y sesión no revocada.
        this.io.use(async (socket, next) => {
            try {
                const token = socket.handshake.auth?.token;
                const session = typeof token === 'string' ? await resolveSession(token) : null;
                if (!session) return next(new Error('unauthorized'));
                socket.data.user = session.user;
                socket.data.exp = session.exp;
                next();
            } catch (err) {
                logger.error(`[socket/auth]: ${err}`);
                next(new Error('unauthorized'));
            }
        });

        this.io.on('connection', (socket) => {
            const user = socket.data.user;
            logger.info(`Socket conectado: ${socket.id} (ficha ${user?.ficha})`);

            // Sala por usuario: permite cerrar sus sockets al revocar la sesión (logout, cambio de contraseña o de rol)
            if (user?.uuid) socket.join(`user:${user.uuid}`);

            // Un socket ya conectado no vuelve a presentar el token: se desconecta cuando éste expira
            let expiryTimer: NodeJS.Timeout | undefined;
            if (typeof socket.data.exp === 'number') {
                const ms = Math.max(0, socket.data.exp * 1000 - Date.now());
                expiryTimer = setTimeout(() => socket.disconnect(true), Math.min(ms, MAX_TIMEOUT_MS));
            }

            socket.on('disconnect', () => {
                if (expiryTimer) clearTimeout(expiryTimer);
                logger.info(`Socket desconectado: ${socket.id}`);
            });
        });
    }

    public static get instance(): SocketServer {
        if (!this._instance) {
            this._instance = new SocketServer();
        }
        return this._instance;
    }

    start(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.httpServer.once('error', reject);
            this.httpServer.listen(this.port, () => {
                logger.info(`Socket Server corriendo en el puerto ${this.port}`);
                resolve();
            });
        });
    }

    stop(): Promise<void> {
        return new Promise((resolve) => this.io.close(() => resolve()));
    }
}
