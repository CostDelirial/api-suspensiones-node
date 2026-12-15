import { pool } from '../../config/db'; 
import ICatSemaforo from '../interfaces/catSemaforo.interface';

export class CatSemaforoDAO {
  static async findAll(): Promise<ICatSemaforo[]> {
    const result = await pool.query('SELECT uuid, name, name AS nombre, color, status FROM cat_semaforo');
    return result.rows;
  }

  static async findByName(name: string): Promise<ICatSemaforo | null> {
    const result = await pool.query('SELECT * FROM cat_semaforo WHERE name = $1 LIMIT 1', [name]);
    return result.rows[0] || null;
  }

  static async findById(id: string): Promise<ICatSemaforo | null> {
    const result = await pool.query('SELECT * FROM cat_semaforo WHERE uuid = $1', [id]);
    return result.rows[0] || null;
  }

  static async create(semaforo: ICatSemaforo): Promise<ICatSemaforo> {
    const query = `
      INSERT INTO cat_semaforo (name, color, usuario_creacion, status, fecha_creacion)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *`;
    const values = [semaforo.name, semaforo.color, semaforo.usuarioCreacion, semaforo.status || 'true', new Date()];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async update(id: string, ducto: ICatSemaforo) {
  const query = `
    UPDATE cat_semaforo
    SET
      name = $1,
      status = $2,
      usuario_actualizacion = $3,
      fecha_actualizacion = $4
    WHERE uuid = $5
    RETURNING *;
  `;

  const values = [
    ducto.name,
    ducto.status,
    ducto.usuarioModificacion,
    new Date(),
    id
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
}
}