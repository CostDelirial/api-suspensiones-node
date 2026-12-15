import { pool } from '../../config/db'; 
import ICatMotivo from '../interfaces/catMotivo.interface';

export class CatMotivoDAO {
  static async findAll(): Promise<ICatMotivo[]> {
    const result = await pool.query('SELECT uuid, name, name AS nombre, logistico, status FROM cat_motivo');
    return result.rows;
  }

  static async findByName(name: string): Promise<ICatMotivo | null> {
    const result = await pool.query('SELECT * FROM cat_motivo WHERE name = $1 LIMIT 1', [name]);
    return result.rows[0] || null;
  }

  static async findById(id: string): Promise<ICatMotivo | null> {
    const result = await pool.query('SELECT * FROM cat_motivo WHERE uuid = $1', [id]);
    return result.rows[0] || null;
  }

  static async create(motivo: ICatMotivo): Promise<ICatMotivo> {
    const query = `
      INSERT INTO cat_motivo (name, usuario_creacion, status, fecha_creacion, logistico, uuid_semaforo)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`;
    const values = [motivo.name, motivo.usuarioCreacion, motivo.status || 'true', new Date(), motivo.logistico, motivo.uuidSemaforo ];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async update(id: string, ducto: ICatMotivo) {
  const query = `
    UPDATE cat_motivo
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