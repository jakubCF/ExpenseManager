import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import heicConvert from 'heic-convert';
import sharp from 'sharp';
import minioClient from '@/lib/minio';

export const runtime = 'nodejs';

const bucketName = 'chris-expenses';
const maxUploadBytes = 30 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Choose a photo to upload' }, { status: 400 });
    }

    const isHeic = /\.hei[cf]$/i.test(file.name) || /image\/hei[cf]/i.test(file.type);
    if (!file.type.startsWith('image/') && !isHeic) {
      return NextResponse.json({ error: 'The selected file must be an image' }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: 'The selected image is empty' }, { status: 400 });
    }

    if (file.size > maxUploadBytes) {
      return NextResponse.json({ error: 'Choose an image smaller than 30 MB' }, { status: 413 });
    }

    let input: Uint8Array = new Uint8Array(await file.arrayBuffer());
    if (isHeic) {
      input = await heicConvert({ buffer: Buffer.from(input), format: 'JPEG', quality: 0.9 });
    }

    const jpeg = await sharp(input)
      .rotate()
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();

    const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const fileName = `processing/${timestamp}-${randomUUID()}.jpg`;
    await minioClient.putObject(bucketName, fileName, jpeg, jpeg.length, {
      'Content-Type': 'image/jpeg',
    });

    return NextResponse.json({ fileName }, { status: 201 });
  } catch (error) {
    console.error('Error uploading bill image:', error);
    return NextResponse.json({ error: 'Could not upload the image. Please try again.' }, { status: 500 });
  }
}
