import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

// 视频生成请求
interface VideoRequestBody {
  imageUrl?: string;
  duration?: number;
  transition?: 'fade' | 'slide' | 'zoom';
  music?: string;
  text?: string;
}

// 检查 FFmpeg 是否可用
function checkFFmpeg(): Promise<boolean> {
  return new Promise((resolve) => {
    const ffmpeg = spawn('ffmpeg', ['-version']);
    ffmpeg.on('close', (code) => {
      resolve(code === 0);
    });
    ffmpeg.on('error', () => {
      resolve(false);
    });
  });
}

// 生成视频（基础版本 - 需要 FFmpeg）
async function generateVideo(
  options: VideoRequestBody
): Promise<{ success: boolean; videoPath?: string; error?: string }> {
  const { duration = 5, transition = 'fade', text } = options;

  // 临时文件路径
  const tempDir = path.join(process.cwd(), 'temp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const outputPath = path.join(tempDir, `video_${Date.now()}.mp4`);

  return new Promise((resolve) => {
    // 由于没有实际图片输入，这里返回提示
    console.log('Video generation:', { duration, transition, text });

    resolve({
      success: false,
      error: '视频生成需要实际的图片源，请先上传图片',
    });
  });
}

export async function POST(request: NextRequest) {
  try {
    const body: VideoRequestBody = await request.json();
    const { duration = 5, transition = 'fade', text } = body;

    // 检查 FFmpeg
    const ffmpegAvailable = await checkFFmpeg();

    if (!ffmpegAvailable) {
      return NextResponse.json({
        success: false,
        error: 'FFmpeg 未安装',
        message: '请安装 FFmpeg 以使用视频生成功能',
        usage: 'Windows: winget install FFmpeg',
      });
    }

    // 生成视频
    const result = await generateVideo({ duration, transition, text });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Video API error:', error);
    return NextResponse.json(
      { error: '视频生成失败' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: '视频生成 API',
    usage: 'POST with { imageUrl, duration, transition, text }',
    transitions: ['fade', 'slide', 'zoom'],
    note: '需要安装 FFmpeg',
  });
}