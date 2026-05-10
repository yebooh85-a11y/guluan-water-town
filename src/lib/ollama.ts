export interface OllamaModel {
  name: string;
  model: string;
  size: number;
  modified_at: string;
}

export interface GenerateRequest {
  model: string;
  prompt: string;
  stream?: boolean;
  options?: {
    temperature?: number;
    top_p?: number;
    top_k?: number;
    num_predict?: number;
    stop?: string[];
  };
}

export interface GenerateResponse {
  model: string;
  response: string;
  done: boolean;
  context?: number[];
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  eval_count?: number;
  eval_duration?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
  options?: {
    temperature?: number;
    top_p?: number;
    top_k?: number;
    num_predict?: number;
    stop?: string[];
  };
}

export interface ChatResponse {
  model: string;
  message: ChatMessage;
  done: boolean;
  total_duration?: number;
}

// 默认配置
const DEFAULT_OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';

export class OllamaClient {
  private host: string;
  private model: string;

  constructor(host: string = DEFAULT_OLLAMA_HOST, model: string = DEFAULT_MODEL) {
    this.host = host;
    this.model = model;
  }

  // 获取可用的模型列表
  async listModels(): Promise<OllamaModel[]> {
    try {
      const response = await fetch(`${this.host}/api/tags`);
      if (!response.ok) {
        throw new Error(`Failed to fetch models: ${response.statusText}`);
      }
      const data = await response.json();
      return data.models || [];
    } catch (error) {
      console.error('Error listing models:', error);
      return [];
    }
  }

  // 生成文本
  async generate(options: Partial<GenerateRequest>): Promise<GenerateResponse> {
    const request: GenerateRequest = {
      model: options.model || this.model,
      prompt: options.prompt || '',
      stream: options.stream ?? false,
      options: {
        temperature: options.options?.temperature ?? 0.7,
        top_p: options.options?.top_p ?? 0.9,
        top_k: options.options?.top_k ?? 40,
        num_predict: options.options?.num_predict ?? 512,
        ...options.options,
      },
    };

    const response = await fetch(`${this.host}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Generation failed: ${response.statusText}`);
    }

    return response.json();
  }

  // 对话生成
  async chat(options: Partial<ChatRequest>): Promise<ChatResponse> {
    const request: ChatRequest = {
      model: options.model || this.model,
      messages: options.messages || [],
      stream: options.stream ?? false,
      options: {
        temperature: options.options?.temperature ?? 0.7,
        top_p: options.options?.top_p ?? 0.9,
        top_k: options.options?.top_k ?? 40,
        num_predict: options.options?.num_predict ?? 512,
        ...options.options,
      },
    };

    const response = await fetch(`${this.host}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Chat failed: ${response.statusText}`);
    }

    return response.json();
  }

  // 生成文案（包装方法）
  async generateContent(
    prompt: string,
    systemPrompt?: string
  ): Promise<string> {
    const messages: ChatMessage[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await this.chat({ messages });
    return response.message.content;
  }

  // 获取模型名称
  getModel(): string {
    return this.model;
  }

  // 设置模型
  setModel(model: string): void {
    this.model = model;
  }
}

// 创建默认客户端
export const ollamaClient = new OllamaClient();