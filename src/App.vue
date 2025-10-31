<template>
    <div class="app-container">
        <header class="header">
            <h1>🏷️ 图片标注工具</h1>
            <div class="header-actions">
                <button @click="handleImport"
                    class="btn-import">📥 导入标注</button>
                <button @click="handleExport"
                    class="btn-export"
                    :disabled="!hasImage">📤 导出标注</button>
                <input ref="importInput"
                    type="file"
                    accept="application/json"
                    style="display: none"
                    @change="onImportFile" />
            </div>
        </header>
        <ImageAnnotator ref="annotatorRef" />
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ImageAnnotator from './components/ImageAnnotator.vue'
import type { AnnotationData } from './types/annotation'

const annotatorRef = ref<InstanceType<typeof ImageAnnotator> | null>(null)
const importInput = ref<HTMLInputElement | null>(null)
const hasImage = ref(false)

const handleExport = () => {
    if (annotatorRef.value) {
        const data = annotatorRef.value.exportAnnotations()
        if (!data) {
            alert('请先上传图片！')
            return
        }

        const json = JSON.stringify(data, null, 2)
        const blob = new Blob([json], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `annotations-${Date.now()}.json`
        a.click()
        URL.revokeObjectURL(url)
    }
}

const handleImport = () => {
    importInput.value?.click()
}

const onImportFile = (event: Event) => {
    const target = event.target as HTMLInputElement
    const file = target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target?.result as string) as AnnotationData
            if (annotatorRef.value) {
                annotatorRef.value.importAnnotations(data)
            }
        } catch (error) {
            alert('导入失败：JSON格式错误！')
            console.error(error)
        }
    }
    reader.readAsText(file)
    target.value = ''
}

// 监听图片加载状态
const updateImageStatus = () => {
    hasImage.value = annotatorRef.value?.hasImage() || false
}

// 定期检查图片状态
setInterval(updateImageStatus, 500)
</script>

<style scoped>
.app-container {
    display: flex;
    flex-direction: column;
    height: 100vh;
    width: 100%;
    background-color: #1a1a1a;
}

.header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 2rem;
    background-color: #2d2d2d;
    border-bottom: 2px solid #404040;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

.header h1 {
    font-size: 1.5rem;
    color: #fff;
    margin: 0;
}

.header-actions {
    display: flex;
    gap: 1rem;
}

.btn-import,
.btn-export {
    padding: 0.7rem 1.5rem;
    font-size: 1rem;
    border-radius: 6px;
    border: none;
    cursor: pointer;
    transition: all 0.3s;
}

.btn-import {
    background-color: #4caf50;
    color: white;
}

.btn-import:hover {
    background-color: #45a049;
}

.btn-export {
    background-color: #2196f3;
    color: white;
}

.btn-export:hover:not(:disabled) {
    background-color: #0b7dda;
}

.btn-export:disabled {
    background-color: #666;
    cursor: not-allowed;
    opacity: 0.5;
}

@media (prefers-color-scheme: light) {
    .app-container {
        background-color: #f5f5f5;
    }

    .header {
        background-color: #fff;
        border-bottom: 2px solid #e0e0e0;
    }

    .header h1 {
        color: #333;
    }
}
</style>
