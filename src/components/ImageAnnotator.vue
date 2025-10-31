<template>
    <div class="annotator-container">
        <div class="main-content">
            <!-- 左侧：图片显示区域 -->
            <div class="canvas-area">
                <div v-if="!imageLoaded"
                    class="drop-zone"
                    @drop.prevent="handleDrop"
                    @dragover.prevent
                    @dragenter.prevent="isDragging = true"
                    @dragleave.prevent="isDragging = false"
                    :class="{ dragging: isDragging }">
                    <div class="drop-hint">
                        <span class="icon">📁</span>
                        <p>拖拽图片到这里</p>
                        <p class="sub-text">或点击选择文件</p>
                        <input ref="fileInput"
                            type="file"
                            accept="image/*"
                            style="display: none"
                            @change="handleFileSelect" />
                        <button @click="fileInput?.click()"
                            class="select-btn">选择图片</button>
                    </div>
                </div>

                <div v-else
                    class="canvas-wrapper">
                    <canvas ref="canvas"
                        @mousedown="handleMouseDown"
                        @mousemove="handleMouseMove"
                        @mouseup="handleMouseUp"
                        @mouseleave="handleMouseLeave"></canvas>
                </div>
            </div>

            <!-- 右侧：标注列表 -->
            <div class="sidebar">
                <div class="sidebar-header">
                    <h3>标注列表 ({{ rectangles.length }})</h3>
                    <button v-if="imageLoaded"
                        @click="clearImage"
                        class="btn-clear">🔄 重新上传</button>
                </div>

                <div class="annotations-list">
                    <div v-for="rect in rectangles"
                        :key="rect.id"
                        class="annotation-item"
                        :class="{ active: selectedRect?.id === rect.id }"
                        @click="selectRect(rect)">
                        <div class="annotation-header">
                            <div class="color-preview"
                                :style="{ backgroundColor: rect.color }"></div>
                            <input v-model="rect.label"
                                @click.stop
                                type="text"
                                placeholder="输入标签..."
                                class="label-input" />
                            <button @click.stop="deleteRect(rect.id)"
                                class="btn-delete">🗑️</button>
                        </div>

                        <div v-if="selectedRect?.id === rect.id"
                            class="annotation-details">
                            <div class="detail-row">
                                <label>颜色：</label>
                                <input v-model="rect.color"
                                    type="color"
                                    @click.stop
                                    class="color-input" />
                            </div>

                            <div class="detail-row">
                                <label>X：</label>
                                <input v-model.number="rect.x"
                                    type="number"
                                    @click.stop
                                    @input="redraw"
                                    class="number-input" />
                            </div>

                            <div class="detail-row">
                                <label>Y：</label>
                                <input v-model.number="rect.y"
                                    type="number"
                                    @click.stop
                                    @input="redraw"
                                    class="number-input" />
                            </div>

                            <div class="detail-row">
                                <label>宽度：</label>
                                <input v-model.number="rect.width"
                                    type="number"
                                    @click.stop
                                    @input="redraw"
                                    class="number-input" />
                            </div>

                            <div class="detail-row">
                                <label>高度：</label>
                                <input v-model.number="rect.height"
                                    type="number"
                                    @click.stop
                                    @input="redraw"
                                    class="number-input" />
                            </div>
                        </div>
                    </div>

                    <div v-if="rectangles.length === 0 && imageLoaded"
                        class="empty-hint">
                        在图片上拖拽鼠标创建标注框
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import type { Rectangle, AnnotationData, Point } from '../types/annotation'

const canvas = ref<HTMLCanvasElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const imageLoaded = ref(false)
const isDragging = ref(false)

const image = ref<HTMLImageElement | null>(null)
const rectangles = ref<Rectangle[]>([])
const selectedRect = ref<Rectangle | null>(null)
const isDrawing = ref(false)
const startPoint = ref<Point | null>(null)
const currentRect = ref<Rectangle | null>(null)

const imageName = ref('')

// 生成随机颜色
const getRandomColor = () => {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE']
    return colors[Math.floor(Math.random() * colors.length)]
}

// 生成唯一ID
const generateId = () => {
    return `rect-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

// 处理文件拖拽
const handleDrop = (event: DragEvent) => {
    isDragging.value = false
    const files = event.dataTransfer?.files
    if (files && files.length > 0) {
        loadImage(files[0])
    }
}

// 处理文件选择
const handleFileSelect = (event: Event) => {
    const target = event.target as HTMLInputElement
    const files = target.files
    if (files && files.length > 0) {
        loadImage(files[0])
    }
}

// 加载图片
const loadImage = (file: File) => {
    if (!file.type.startsWith('image/')) {
        alert('请选择图片文件！')
        return
    }

    imageName.value = file.name
    const reader = new FileReader()
    reader.onload = (e) => {
        const img = new Image()
        img.onload = () => {
            image.value = img
            imageLoaded.value = true
            initCanvas()
        }
        img.src = e.target?.result as string
    }
    reader.readAsDataURL(file)
}

// 初始化画布
const initCanvas = () => {
    if (!canvas.value || !image.value) return

    const container = canvas.value.parentElement
    if (!container) return

    const containerWidth = container.clientWidth
    const containerHeight = container.clientHeight

    const imgAspect = image.value.width / image.value.height
    const containerAspect = containerWidth / containerHeight

    let canvasWidth, canvasHeight

    if (imgAspect > containerAspect) {
        canvasWidth = containerWidth
        canvasHeight = containerWidth / imgAspect
    } else {
        canvasHeight = containerHeight
        canvasWidth = containerHeight * imgAspect
    }

    canvas.value.width = canvasWidth
    canvas.value.height = canvasHeight

    redraw()
}

// 重绘画布
const redraw = () => {
    if (!canvas.value || !image.value) return

    const ctx = canvas.value.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.value.width, canvas.value.height)
    ctx.drawImage(image.value, 0, 0, canvas.value.width, canvas.value.height)

    // 绘制所有矩形
    rectangles.value.forEach((rect) => {
        drawRectangle(ctx, rect, rect.id === selectedRect.value?.id)
    })

    // 绘制当前正在画的矩形
    if (isDrawing.value && currentRect.value) {
        drawRectangle(ctx, currentRect.value, false, true)
    }
}

// 绘制矩形
const drawRectangle = (
    ctx: CanvasRenderingContext2D,
    rect: Rectangle,
    isSelected: boolean,
    isDrawing: boolean = false
) => {
    ctx.strokeStyle = rect.color
    ctx.lineWidth = isSelected ? 3 : 2
    ctx.setLineDash(isDrawing ? [5, 5] : [])
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)

    if (!isDrawing) {
        ctx.fillStyle = rect.color + '33'
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height)

        // 绘制标签
        if (rect.label) {
            ctx.fillStyle = rect.color
            ctx.font = '14px Arial'
            const textWidth = ctx.measureText(rect.label).width
            ctx.fillRect(rect.x, rect.y - 20, textWidth + 10, 20)
            ctx.fillStyle = '#fff'
            ctx.fillText(rect.label, rect.x + 5, rect.y - 5)
        }
    }

    ctx.setLineDash([])
}

// 获取鼠标在画布上的坐标
const getMousePos = (event: MouseEvent): Point => {
    if (!canvas.value) return { x: 0, y: 0 }
    const rect = canvas.value.getBoundingClientRect()
    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
    }
}

// 鼠标按下
const handleMouseDown = (event: MouseEvent) => {
    const pos = getMousePos(event)

    // 检查是否点击了已有矩形
    const clickedRect = rectangles.value.find((rect) => {
        return (
            pos.x >= rect.x &&
            pos.x <= rect.x + rect.width &&
            pos.y >= rect.y &&
            pos.y <= rect.y + rect.height
        )
    })

    if (clickedRect) {
        selectRect(clickedRect)
        return
    }

    // 开始绘制新矩形
    isDrawing.value = true
    startPoint.value = pos
    currentRect.value = {
        id: generateId(),
        x: pos.x,
        y: pos.y,
        width: 0,
        height: 0,
        label: '',
        color: getRandomColor(),
    }
    selectedRect.value = null
}

// 鼠标移动
const handleMouseMove = (event: MouseEvent) => {
    if (!isDrawing.value || !startPoint.value || !currentRect.value) return

    const pos = getMousePos(event)
    const width = pos.x - startPoint.value.x
    const height = pos.y - startPoint.value.y

    currentRect.value.x = width < 0 ? pos.x : startPoint.value.x
    currentRect.value.y = height < 0 ? pos.y : startPoint.value.y
    currentRect.value.width = Math.abs(width)
    currentRect.value.height = Math.abs(height)

    redraw()
}

// 鼠标抬起
const handleMouseUp = () => {
    if (isDrawing.value && currentRect.value) {
        if (currentRect.value.width > 10 && currentRect.value.height > 10) {
            rectangles.value.push({ ...currentRect.value })
            selectedRect.value = rectangles.value[rectangles.value.length - 1]
        }
        isDrawing.value = false
        startPoint.value = null
        currentRect.value = null
        redraw()
    }
}

// 鼠标离开
const handleMouseLeave = () => {
    if (isDrawing.value) {
        handleMouseUp()
    }
}

// 选择矩形
const selectRect = (rect: Rectangle) => {
    selectedRect.value = rect
    redraw()
}

// 删除矩形
const deleteRect = (id: string) => {
    rectangles.value = rectangles.value.filter((rect) => rect.id !== id)
    if (selectedRect.value?.id === id) {
        selectedRect.value = null
    }
    redraw()
}

// 清除图片
const clearImage = () => {
    if (confirm('确定要清除当前图片和所有标注吗？')) {
        imageLoaded.value = false
        image.value = null
        rectangles.value = []
        selectedRect.value = null
        imageName.value = ''
    }
}

// 导出标注
const exportAnnotations = (): AnnotationData | null => {
    if (!image.value) return null

    return {
        imageName: imageName.value,
        imageWidth: image.value.width,
        imageHeight: image.value.height,
        rectangles: rectangles.value.map((rect) => ({ ...rect })),
    }
}

// 导入标注
const importAnnotations = (data: AnnotationData) => {
    if (!imageLoaded.value) {
        alert('请先上传图片！')
        return
    }

    rectangles.value = data.rectangles.map((rect) => ({ ...rect }))
    selectedRect.value = null
    redraw()
}

// 检查是否有图片
const hasImage = () => {
    return imageLoaded.value
}

// 窗口大小改变时重新绘制
const handleResize = () => {
    if (imageLoaded.value) {
        initCanvas()
    }
}

onMounted(() => {
    window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
    window.removeEventListener('resize', handleResize)
})

// 暴露方法给父组件
defineExpose({
    exportAnnotations,
    importAnnotations,
    hasImage,
})
</script>

<style scoped>
.annotator-container {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.main-content {
    flex: 1;
    display: flex;
    gap: 1rem;
    padding: 1rem;
    overflow: hidden;
}

.canvas-area {
    flex: 3;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: #2d2d2d;
    border-radius: 8px;
    overflow: hidden;
}

.drop-zone {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 3px dashed #666;
    border-radius: 8px;
    transition: all 0.3s;
}

.drop-zone.dragging {
    border-color: #4caf50;
    background-color: rgba(76, 175, 80, 0.1);
}

.drop-hint {
    text-align: center;
    color: #aaa;
}

.drop-hint .icon {
    font-size: 4rem;
    display: block;
    margin-bottom: 1rem;
}

.drop-hint p {
    margin: 0.5rem 0;
    font-size: 1.2rem;
}

.drop-hint .sub-text {
    font-size: 0.9rem;
    color: #888;
}

.select-btn {
    margin-top: 1rem;
    padding: 0.8rem 2rem;
    background-color: #4caf50;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 1rem;
}

.select-btn:hover {
    background-color: #45a049;
}

.canvas-wrapper {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
}

canvas {
    max-width: 95%;
    max-height: 95%;
    cursor: crosshair;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
}

.sidebar {
    width: 280px;
    min-width: 280px;
    background-color: #2d2d2d;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.sidebar-header {
    padding: 1rem;
    border-bottom: 2px solid #404040;
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.sidebar-header h3 {
    margin: 0;
    color: #fff;
    font-size: 1.1rem;
}

.btn-clear {
    padding: 0.4rem 0.8rem;
    font-size: 0.85rem;
    background-color: #ff9800;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
}

.btn-clear:hover {
    background-color: #f57c00;
}

.annotations-list {
    flex: 1;
    overflow-y: auto;
    padding: 0.5rem;
}

.annotation-item {
    background-color: #3d3d3d;
    border-radius: 6px;
    padding: 0.8rem;
    margin-bottom: 0.5rem;
    cursor: pointer;
    transition: all 0.2s;
}

.annotation-item:hover {
    background-color: #454545;
}

.annotation-item.active {
    background-color: #4a4a4a;
    border: 2px solid #2196f3;
}

.annotation-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.color-preview {
    width: 20px;
    height: 20px;
    border-radius: 4px;
    border: 1px solid #666;
}

.label-input {
    flex: 1;
    padding: 0.4rem;
    background-color: #2d2d2d;
    border: 1px solid #555;
    border-radius: 4px;
    color: #fff;
    font-size: 0.9rem;
}

.btn-delete {
    padding: 0.3rem 0.6rem;
    background-color: #f44336;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.9rem;
}

.btn-delete:hover {
    background-color: #d32f2f;
}

.annotation-details {
    margin-top: 0.8rem;
    padding-top: 0.8rem;
    border-top: 1px solid #555;
}

.detail-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
}

.detail-row label {
    min-width: 50px;
    color: #aaa;
    font-size: 0.85rem;
}

.color-input {
    width: 60px;
    height: 30px;
    border: 1px solid #555;
    border-radius: 4px;
    cursor: pointer;
}

.number-input {
    flex: 1;
    padding: 0.3rem;
    background-color: #2d2d2d;
    border: 1px solid #555;
    border-radius: 4px;
    color: #fff;
    font-size: 0.85rem;
}

.empty-hint {
    text-align: center;
    color: #888;
    padding: 2rem;
    font-size: 0.9rem;
}

@media (prefers-color-scheme: light) {

    .canvas-area,
    .sidebar,
    .annotation-item {
        background-color: #fff;
    }

    .drop-zone {
        border-color: #ccc;
    }

    .sidebar-header {
        border-bottom: 2px solid #e0e0e0;
    }

    .sidebar-header h3,
    .label-input,
    .number-input {
        color: #333;
    }

    .annotation-item {
        background-color: #f5f5f5;
    }

    .annotation-item:hover {
        background-color: #eeeeee;
    }

    .annotation-item.active {
        background-color: #e3f2fd;
    }

    .label-input,
    .number-input,
    .color-input {
        background-color: #fff;
        border-color: #ccc;
    }

    .detail-row label {
        color: #666;
    }

    .empty-hint {
        color: #999;
    }
}
</style>
