'use client';

import { useState, useEffect, useRef } from 'react';

interface GeneratedContent {
  content: string;
  filter: {
    isClean: boolean;
    risk: string;
    found: any[];
  };
  metadata: {
    topic: string;
    platform: string;
    style: string;
    hotspots: any[];
    foods: any[];
  };
}

interface MediaFile {
  name: string;
  url: string;
  type: 'image' | 'video';
}

const TOPIC_SUGGESTIONS = [
  '夏日穿搭',
  '夜景打卡',
  '美食推荐',
  '汉服拍照',
  '周末遛娃',
  '情侣约会',
  '闺蜜下午茶',
  '中秋灯会',
  '春季赏花',
  '冬季雪景',
];

const STYLE_OPTIONS = [
  { value: 'general', label: '通用' },
  { value: 'fashion', label: '时尚' },
  { value: 'food', label: '美食' },
  { value: 'photo', label: '拍照' },
];

const LENGTH_OPTIONS = [
  { value: 'short', label: '短' },
  { value: 'medium', label: '中' },
  { value: 'long', label: '长' },
];

export default function Home() {
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState<'xiaohongshu' | 'douyin'>('xiaohongshu');
  const [style, setStyle] = useState('general');
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [generatedContent, setGeneratedContent] = useState<GeneratedContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // 多媒体相关状态
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [generatingMedia, setGeneratingMedia] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [apiProvider, setApiProvider] = useState<'ollama' | 'openai'>('ollama');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载时显示欢迎信息
  useEffect(() => {
    setGeneratedContent(null);
  }, [topic]);

  // 加载保存的 API Key
  useEffect(() => {
    const savedKey = localStorage.getItem('apiKey');
    const savedProvider = localStorage.getItem('apiProvider');
    if (savedKey) setApiKey(savedKey);
    if (savedProvider) setApiProvider(savedProvider as 'ollama' | 'openai');
  }, []);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      setError('请输入主题');
      return;
    }

    setLoading(true);
    setError('');
    setGeneratedContent(null);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, platform, style, length, apiKey, apiProvider }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '生成失败');
      }

      setGeneratedContent(data);
    } catch (err: any) {
      setError(err.message || '生成失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedContent) return;

    try {
      await navigator.clipboard.writeText(generatedContent.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('复制失败');
    }
  };

  const handlePublish = async () => {
    if (!generatedContent) return;

    try {
      const response = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: generatedContent.content,
          platform,
        }),
      });

      const data = await response.json();
      if (data.success) {
        if (platform === 'xiaohongshu') {
          window.open('https://creator.xiaohongshu.com/publish/publish', '_blank');
        } else {
          window.open('https://creator.douyin.com/dycreate/creator', '_blank');
        }
      }
    } catch {
      setError('发布跳转失败，请手动打开对应平台');
    }
  };

  // 上传参考素材
  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const newFiles: MediaFile[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isVideo = file.type.startsWith('video/');
      const url = URL.createObjectURL(file);
      newFiles.push({
        name: file.name,
        url,
        type: isVideo ? 'video' : 'image',
      });
    }

    setMediaFiles([...mediaFiles, ...newFiles]);
    setUploading(false);
  };

  const removeMedia = (index: number) => {
    setMediaFiles(mediaFiles.filter((_, i) => i !== index));
  };

  // 生成图片（预留功能）
  const handleGenerateImages = async () => {
    if (!generatedContent) return;

    setGeneratingMedia(true);
    try {
      const response = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: generatedContent.content,
          style: style === 'fashion' ? 'modern' : 'ancient',
        }),
      });

      const data = await response.json();
      if (data.success && data.imageUrl) {
        setGeneratedImages([data.imageUrl]);
      }
    } catch (err) {
      console.error('Image generation error:', err);
    } finally {
      setGeneratingMedia(false);
    }
  };

  // 保存 API 设置
  const saveApiSettings = () => {
    localStorage.setItem('apiKey', apiKey);
    localStorage.setItem('apiProvider', apiProvider);
    setShowSettings(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-amber-100 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-2xl">🏮</div>
            <div>
              <h1 className="text-xl font-bold text-amber-800">古栾水镇</h1>
              <p className="text-xs text-amber-600">社交媒体内容生成</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="text-sm text-amber-700 hover:text-amber-800"
            >
              ⚙️ 设置
            </button>
            <span className="text-sm text-amber-700">{platform === 'xiaohongshu' ? '小红书' : '抖音'}</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* API 设置面板 */}
        {showSettings && (
          <section className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
            <h2 className="text-lg font-semibold text-amber-800 mb-4">AI 服务配置</h2>
            <p className="text-sm text-gray-600 mb-4">
              选择 AI 服务商：本地 Ollama（免费，需客户自行部署）或 云端 API（需配置 Key）
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-amber-700 mb-2">AI 服务商</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setApiProvider('ollama')}
                    className={`flex-1 py-2 px-4 rounded-lg font-medium transition ${
                      apiProvider === 'ollama'
                        ? 'bg-amber-600 text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    🤖 Ollama (本地)
                  </button>
                  <button
                    onClick={() => setApiProvider('openai')}
                    className={`flex-1 py-2 px-4 rounded-lg font-medium transition ${
                      apiProvider === 'openai'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    ☁️ 云端 API
                  </button>
                </div>
              </div>

              {apiProvider === 'openai' && (
                <div>
                  <label className="block text-sm text-amber-700 mb-2">
                    API Key {apiProvider === 'openai' && '(可选，由客户提供)'}
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="sk-..."
                    className="w-full px-4 py-3 rounded-xl border border-amber-200 bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent outline-none transition"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    支持 OpenAI、Anthropic、Google 等兼容 OpenAI 格式的 API
                  </p>
                </div>
              )}

              <button
                onClick={saveApiSettings}
                className="w-full py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700 transition"
              >
                保存设置
              </button>
            </div>
          </section>
        )}

        {/* 主题输入区 */}
        <section className="mb-8">
          <label className="block text-sm font-medium text-amber-800 mb-2">
            输入主题
          </label>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="如：夏日穿搭、夜景打卡..."
              className="flex-1 px-4 py-3 rounded-xl border border-amber-200 bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent outline-none transition"
            />
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="px-6 py-3 bg-amber-600 text-white rounded-xl font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? '生成中...' : '生成'}
            </button>
          </div>

          {/* 快捷建议 */}
          <div className="flex flex-wrap gap-2">
            {TOPIC_SUGGESTIONS.map((t) => (
              <button
                key={t}
                onClick={() => setTopic(t)}
                className="px-3 py-1.5 text-sm bg-white border border-amber-200 rounded-full text-amber-700 hover:bg-amber-50 transition"
              >
                {t}
              </button>
            ))}
          </div>
        </section>

        {/* 参数配置 */}
        <section className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
          <h2 className="text-lg font-semibold text-amber-800 mb-4">参数配置</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 平台选择 */}
            <div>
              <label className="block text-sm text-amber-700 mb-2">平台</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setPlatform('xiaohongshu')}
                  className={`flex-1 py-2 px-4 rounded-lg font-medium transition ${
                    platform === 'xiaohongshu'
                      ? 'bg-red-500 text-white'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  小红书
                </button>
                <button
                  onClick={() => setPlatform('douyin')}
                  className={`flex-1 py-2 px-4 rounded-lg font-medium transition ${
                    platform === 'douyin'
                      ? 'bg-black text-white'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  抖音
                </button>
              </div>
            </div>

            {/* 风格 */}
            <div>
              <label className="block text-sm text-amber-700 mb-2">风格</label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full py-2 px-4 rounded-lg border border-amber-200 bg-white focus:ring-2 focus:ring-amber-400 outline-none"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 长度 */}
            <div>
              <label className="block text-sm text-amber-700 mb-2">文案长度</label>
              <div className="flex gap-2">
                {LENGTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setLength(opt.value as any)}
                    className={`flex-1 py-2 px-3 rounded-lg font-medium text-sm transition ${
                      length === opt.value
                        ? 'bg-amber-600 text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 上传参考素材 */}
        <section className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
          <h2 className="text-lg font-semibold text-amber-800 mb-4">📎 上传参考素材（可选）</h2>
          <p className="text-sm text-gray-600 mb-4">
            上传参考图片/视频，AI 生成时会参考这些素材的风格
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={handleMediaUpload}
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-amber-200 rounded-xl p-8 text-center cursor-pointer hover:border-amber-400 transition"
          >
            {uploading ? (
              <p className="text-amber-600">上传中...</p>
            ) : (
              <div>
                <p className="text-3xl mb-2">📁</p>
                <p className="text-amber-700">点击上传图片或视频</p>
                <p className="text-xs text-gray-500">支持 JPG、PNG、MP4 等格式</p>
              </div>
            )}
          </div>

          {/* 已上传的素材预览 */}
          {mediaFiles.length > 0 && (
            <div className="mt-4 grid grid-cols-4 gap-2">
              {mediaFiles.map((file, index) => (
                <div key={index} className="relative group">
                  {file.type === 'video' ? (
                    <video src={file.url} className="w-full h-24 object-cover rounded-lg" />
                  ) : (
                    <img src={file.url} alt={file.name} className="w-full h-24 object-cover rounded-lg" />
                  )}
                  <button
                    onClick={() => removeMedia(index)}
                    className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full text-sm opacity-0 group-hover:opacity-100 transition"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 错误提示 */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
            {error}
          </div>
        )}

        {/* 生成结果 */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block text-4xl mb-4 animate-bounce">🏮</div>
            <p className="text-amber-700">AI 正在生成内容...</p>
          </div>
        )}

        {generatedContent && (
          <section className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-amber-800">生成结果</h2>
              <div className="flex items-center gap-2">
                {/* 违禁词检测状态 */}
                <span
                  className={`px-3 py-1 rounded-full text-sm ${
                    generatedContent.filter.isClean
                      ? 'bg-green-100 text-green-700'
                      : generatedContent.filter.risk === 'high'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-yellow-100 text-yellow-700'
                  }`}
                >
                  {generatedContent.filter.isClean ? '✓ 审核通过' : '⚠ 需修改'}
                </span>
              </div>
            </div>

            {/* 文案内容 */}
            <div className="bg-gray-50 rounded-xl p-4 mb-4 whitespace-pre-wrap text-gray-800">
              {generatedContent.content}
            </div>

            {/* 违禁词提示 */}
            {!generatedContent.filter.isClean && (
              <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-sm text-yellow-800 font-medium mb-1">检测到以下问题：</p>
                {generatedContent.filter.found.map((cat: any, idx: number) => (
                  <div key={idx} className="text-sm text-yellow-700">
                    {cat.category}：{cat.words.join(', ')}
                    {cat.replacements.length > 0 && (
                      <span className="text-gray-500">
                        {' '}
                        → 建议改为：{cat.replacements.join(', ')}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 关联信息 */}
            {(generatedContent.metadata.hotspots?.length > 0 || generatedContent.metadata.foods?.length > 0) && (
              <div className="text-sm text-amber-600 mb-4">
                {generatedContent.metadata.hotspots?.length > 0 && (
                  <p>📍 打卡点：{generatedContent.metadata.hotspots.map((h: any) => h.name).join('、')}</p>
                )}
                {generatedContent.metadata.foods?.length > 0 && (
                  <p>🍜 美食：{generatedContent.metadata.foods.map((f: any) => f.name).join('、')}</p>
                )}
              </div>
            )}

            {/* 操作按钮 */}
            <div className="flex gap-3">
              <button
                onClick={handleCopy}
                className="flex-1 py-3 bg-amber-100 text-amber-800 rounded-xl font-medium hover:bg-amber-200 transition"
              >
                {copied ? '✓ 已复制' : '复制文案'}
              </button>
              <button
                onClick={handlePublish}
                className="flex-1 py-3 bg-amber-600 text-white rounded-xl font-medium hover:bg-amber-700 transition"
              >
                分享到{platform === 'xiaohongshu' ? '小红书' : '抖音'}
              </button>
            </div>
          </section>
        )}

        {/* 图片/视频生成预留区 */}
        <section className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-amber-800">🎨 生成图片/视频</h2>
            <button
              onClick={handleGenerateImages}
              disabled={generatingMedia || !generatedContent}
              className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {generatingMedia ? '生成中...' : '生成图片'}
            </button>
          </div>

          {generatedImages.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {generatedImages.map((img, index) => (
                <div key={index} className="relative">
                  <img src={img} alt={`Generated ${index + 1}`} className="w-full rounded-lg" />
                </div>
              ))}
            </div>
          ) : (
            <div className="border-2 border-dashed border-gray-200 rounded-xl p-12 text-center">
              <div className="text-4xl mb-2 opacity-50">🖼️</div>
              <p className="text-gray-500">生成图片将在这里展示</p>
              <p className="text-xs text-gray-400 mt-1">点击上方「生成图片」按钮开始生成</p>
            </div>
          )}
        </section>

        {/* 底部提示 */}
        <div className="text-center text-sm text-amber-600">
          <p>🎯 基于古栾水镇素材库 | AI 生成 | 支持违禁词检测</p>
        </div>
      </main>
    </div>
  );
}