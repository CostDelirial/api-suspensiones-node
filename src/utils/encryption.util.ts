import bcrypt from 'bcryptjs';

export default class EncryptioClass {
    async generateSalt(): Promise<string> {
        return bcrypt.genSalt(10);
    }

    async hashPasswordWithSalt(password: string, salt: string): Promise<string> {
        return bcrypt.hash(password, salt);
    }

    async hashPassword(password: string): Promise<string> {
        const salt = await bcrypt.genSalt(10);
        return bcrypt.hash(password, salt);
    }

    async comparePassword(plainPassword: string, hashPassword: string): Promise<boolean> {
        if (!plainPassword || !hashPassword) return false;
        return bcrypt.compare(plainPassword, hashPassword);
    }
}
