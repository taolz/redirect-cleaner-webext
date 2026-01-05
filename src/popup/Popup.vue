<script setup lang="ts">
import Logo from '~/components/Logo.vue'
import { ref, computed, onMounted } from 'vue'
import { redirectRules, addRedirectRule, deleteRedirectRule, toggleRedirectRule } from '~/logic/redirectRules'

// 获取当前标签页的 URL
const currentUrl = ref('')
const isCreating = ref(false)

// 新规则表单
const newRule = ref({
  name: '',
  urlPattern: '',
  targetKey: '',
})

// 计算属性：按创建时间排序的规则列表
const sortedRules = computed(() => {
  return [...redirectRules.value].sort((a, b) => b.createdAt - a.createdAt)
})

// 提取当前 URL 中的参数
const extractParamsFromUrl = (url: string) => {
  try {
    const urlObj = new URL(url)
    return Array.from(urlObj.searchParams.keys())
  } catch {
    return []
  }
}

// 从当前 URL 自动提取信息
const autoExtractFromCurrentUrl = async () => {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    if (tab.url) {
      currentUrl.value = tab.url
      const urlObj = new URL(tab.url)
      const hostname = urlObj.hostname

      // 自动填充规则表单
      newRule.value.urlPattern = `*.${hostname}/*`

      // 自动检测可能的目标参数
      const params = extractParamsFromUrl(tab.url)
      const potentialTargetKeys = params.filter(key =>
        ['target', 'url', 'link', 'to', 'redirect', 'destination'].includes(key.toLowerCase())
      )

      if (potentialTargetKeys.length > 0) {
        newRule.value.targetKey = potentialTargetKeys[0]
      }

      // 自动生成规则名称
      newRule.value.name = `${hostname} 规则`

      isCreating.value = true
    }
  } catch (error) {
    console.error('Failed to get current tab:', error)
  }
}

// 创建规则
const createRule = () => {
  if (newRule.value.name && newRule.value.urlPattern && newRule.value.targetKey) {
    addRedirectRule({
      name: newRule.value.name,
      urlPattern: newRule.value.urlPattern,
      targetKey: newRule.value.targetKey,
      enabled: true,
    })

    // 重置表单
    newRule.value = {
      name: '',
      urlPattern: '',
      targetKey: '',
    }

    isCreating.value = false
  }
}

// 取消创建
const cancelCreate = () => {
  isCreating.value = false
  newRule.value = {
    name: '',
    urlPattern: '',
    targetKey: '',
  }
}

// 导出规则
const exportRules = () => {
  const dataStr = JSON.stringify(redirectRules.value, null, 2)
  const dataBlob = new Blob([dataStr], { type: 'application/json' })
  const url = URL.createObjectURL(dataBlob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'redirect-rules.json'
  link.click()
  URL.revokeObjectURL(url)
}

// 初始化
onMounted(() => {
  // 可以在这里添加初始化逻辑
})
</script>

<template>
  <main class="w-[400px] p-4 text-gray-700">
    <div class="flex justify-between items-center mb-4">
      <Logo />
      <h1 class="text-xl font-bold">Redirect Cleaner</h1>
    </div>

    <!-- 操作按钮 -->
    <div class="flex gap-2 mb-4">
      <button
        class="btn btn-primary flex-1"
        @click="autoExtractFromCurrentUrl"
      >
        从当前页面创建规则
      </button>
      <button
        class="btn btn-secondary"
        @click="exportRules"
      >
        导出配置
      </button>
    </div>

    <!-- 创建规则表单 -->
    <div v-if="isCreating" class="mb-6 p-4 bg-gray-50 rounded-lg">
      <h2 class="text-lg font-semibold mb-3">创建新规则</h2>

      <div class="mb-3">
        <label class="block text-sm font-medium mb-1">规则名称</label>
        <input
          v-model="newRule.name"
          type="text"
          class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="输入规则名称"
        >
      </div>

      <div class="mb-3">
        <label class="block text-sm font-medium mb-1">URL 模式</label>
        <input
          v-model="newRule.urlPattern"
          type="text"
          class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="例如: *.example.com/*"
        >
      </div>

      <div class="mb-3">
        <label class="block text-sm font-medium mb-1">目标参数名</label>
        <input
          v-model="newRule.targetKey"
          type="text"
          class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="例如: target"
        >
      </div>

      <div class="flex gap-2">
        <button
          class="btn btn-primary flex-1"
          @click="createRule"
        >
          保存规则
        </button>
        <button
          class="btn btn-secondary"
          @click="cancelCreate"
        >
          取消
        </button>
      </div>
    </div>

    <!-- 规则列表 -->
    <div>
      <h2 class="text-lg font-semibold mb-3">当前规则</h2>

      <div v-if="sortedRules.length === 0" class="text-center py-6 text-gray-500">
        暂无规则，请点击上方按钮创建
      </div>

      <div v-else class="space-y-3">
        <div
          v-for="rule in sortedRules"
          :key="rule.id"
          class="p-3 bg-gray-50 rounded-lg flex items-center justify-between"
        >
          <div class="flex-1">
            <div class="font-medium">{{ rule.name }}</div>
            <div class="text-sm text-gray-500">{{ rule.urlPattern }}</div>
            <div class="text-xs text-gray-400">目标参数: {{ rule.targetKey }}</div>
          </div>

          <div class="flex items-center gap-2">
            <!-- 启用/禁用开关 -->
            <label class="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                v-model="rule.enabled"
                class="sr-only peer"
                @change="toggleRedirectRule(rule.id)"
              >
              <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>

            <!-- 删除按钮 -->
            <button
              class="btn btn-danger btn-sm"
              @click="deleteRedirectRule(rule.id)"
            >
              删除
            </button>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background-color: #3b82f6;
  color: white;
}

.btn-primary:hover {
  background-color: #2563eb;
}

.btn-secondary {
  background-color: #6b7280;
  color: white;
}

.btn-secondary:hover {
  background-color: #4b5563;
}

.btn-danger {
  background-color: #ef4444;
  color: white;
}

.btn-danger:hover {
  background-color: #dc2626;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
}
</style>
