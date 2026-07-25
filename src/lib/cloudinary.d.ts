export function uploadFile(buffer: Buffer, fileName: string, folder?: string): Promise<{ url: string; publicId?: string }>;
