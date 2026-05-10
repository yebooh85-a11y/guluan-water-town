import fs from 'fs';
import path from 'path';

interface BannedWords {
  sensitive: string[];
  banned: string[];
  political: string[];
  scam: string[];
  emoticons: string[];
}

interface FilterResult {
  isClean: boolean;
  risk: 'low' | 'medium' | 'high';
  found: {
    category: string;
    words: string[];
    replacements: string[];
  }[];
}

// 加载违禁词库
function loadBannedWords(): BannedWords {
  const filePath = path.join(process.cwd(), 'src', 'data', 'banned-words.json');
  const data = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(data);
}

// 检测文本中的违禁词
export function filterKeywords(text: string): FilterResult {
  const bannedWords = loadBannedWords();
  const allCategories: { category: string; words: string[]; replacements: string[] }[] = [];

  // 检测敏感词
  for (const [category, words] of Object.entries(bannedWords)) {
    const found: string[] = [];
    const replacements: string[] = [];

    for (const word of words) {
      if (text.toLowerCase().includes(word.toLowerCase())) {
        found.push(word);
        // 提供替换建议
        replacements.push(getReplacement(word, category));
      }
    }

    if (found.length > 0) {
      allCategories.push({
        category: getCategoryName(category),
        words: found,
        replacements,
      });
    }
  }

  // 计算风险等级
  const totalFound = allCategories.reduce((sum, cat) => sum + cat.words.length, 0);
  let risk: 'low' | 'medium' | 'high' = 'low';
  if (totalFound > 0) {
    const hasHighRisk = allCategories.some(
      (cat) => cat.category === '政治敏感' || cat.category === '违禁内容'
    );
    risk = hasHighRisk ? 'high' : totalFound > 2 ? 'medium' : 'low';
  }

  return {
    isClean: totalFound === 0,
    risk,
    found: allCategories,
  };
}

// 获取分类中文名
function getCategoryName(category: string): string {
  const names: Record<string, string> = {
    sensitive: '敏感话题',
    banned: '违禁内容',
    political: '政治敏感',
    scam: '虚假宣传',
    emoticons: '敏感表情',
  };
  return names[category] || category;
}

// 获取替换建议
function getReplacement(word: string, category: string): string {
  const replacements: Record<string, Record<string, string>> = {
    sensitive: {
      维权: '依法维权',
      抗议: '建议反馈',
    },
    banned: {
      色情: '时尚',
      低俗: '通俗',
      赌博: '娱乐',
    },
    political: {
      领导: '负责人',
      主席: '负责人',
    },
    scam: {
      根治: '调理',
      治愈: '改善',
      '包治百病': '健康养生',
    },
  };
  return replacements[category]?.[word] || '***';
}

// 检查文本是否可以通过
export function checkContent(text: string): { passed: boolean; message: string } {
  const result = filterKeywords(text);

  if (result.isClean) {
    return { passed: true, message: '内容审核通过' };
  }

  const warnings = result.found
    .map((cat) => `${cat.category}: ${cat.words.join(', ')}`)
    .join('\n');

  return {
    passed: result.risk !== 'high',
    message: `检测到以下问题:\n${warnings}\n\n建议修改后重试`,
  };
}