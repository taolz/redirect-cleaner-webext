import { useWebExtensionStorage } from '~/composables/useWebExtensionStorage'

// 定义重定向规则接口
export interface RedirectRule {
  id: string; // 规则ID
  name: string; // 规则名称
  urlPattern: string; // 匹配的URL模式
  targetKey: string; // 目标URL的参数名，如target
  enabled: boolean; // 是否启用
  createdAt: number; // 创建时间
}

// 初始规则示例
const initialRules: RedirectRule[] = [
  {
    id: '1',
    name: '知乎链接重定向',
    urlPattern: '*.zhihu.com/*',
    targetKey: 'target',
    enabled: true,
    createdAt: Date.now(),
  },
  {
    id: '2',
    name: '示例规则',
    urlPattern: '*.example.com/*',
    targetKey: 'target',
    enabled: true,
    createdAt: Date.now(),
  },
]

// 创建规则存储
export const { data: redirectRules, dataReady: redirectRulesReady } = useWebExtensionStorage<RedirectRule[]>('redirect-rules', initialRules)

// 添加规则
export function addRedirectRule(rule: Omit<RedirectRule, 'id' | 'createdAt'>) {
  const newRule: RedirectRule = {
    ...rule,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  redirectRules.value.push(newRule)
  return newRule
}

// 删除规则
export function deleteRedirectRule(id: string) {
  const index = redirectRules.value.findIndex(rule => rule.id === id)
  if (index !== -1) {
    redirectRules.value.splice(index, 1)
  }
}

// 更新规则
export function updateRedirectRule(id: string, updates: Partial<RedirectRule>) {
  const rule = redirectRules.value.find(rule => rule.id === id)
  if (rule) {
    Object.assign(rule, updates)
  }
}

// 切换规则启用状态
export function toggleRedirectRule(id: string) {
  const rule = redirectRules.value.find(rule => rule.id === id)
  if (rule) {
    rule.enabled = !rule.enabled
  }
}

// 从URL中提取目标URL
export function extractTargetUrl(url: string, targetKey: string): string | null {
  try {
    const urlObj = new URL(url)
    return urlObj.searchParams.get(targetKey)
  } catch {
    return null
  }
}

// 检查URL是否匹配规则
export function isUrlMatchPattern(url: string, pattern: string): boolean {
  try {
    // 将通配符转换为正则表达式
    const regexPattern = pattern
      .replace(/\./g, '\\.') // 转义点号
      .replace(/\*/g, '.*') // 将*替换为正则表达式的.*

    // 创建正则表达式，允许URL中包含协议和其他部分
    const regex = new RegExp(regexPattern, 'i')

    // 直接测试完整URL
    return regex.test(url)
  } catch {
    return false
  }
}
