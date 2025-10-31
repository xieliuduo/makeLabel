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
                    class="image-wrapper">
                    <div class="image-container"
                        ref="imageContainer"
                        @mousedown="handleMouseDown"
                        @mousemove="handleMouseMove"
                        @mouseup="handleMouseUp"
                        @mouseleave="handleMouseLeave">
                        <img :src="imageSrc"
                            alt="标注图片"
                            @load="onImageLoad" />

                        <!-- 已有的标注框 -->
                        <div v-for="rect in rectangles"
                            :key="rect.id"
                            class="annotation-box"
                            :class="{ active: selectedRect?.id === rect.id }"
                            :style="{
                                left: rect.x + 'px',
                                top: rect.y + 'px',
                                width: rect.width + 'px',
                                height: rect.height + 'px',
                                borderColor: rect.color,
                                backgroundColor: rect.color + '20'
                            }"
                            @mousedown.stop="startDragRect($event, rect)">
                            <div v-if="rect.label"
                                class="label-tag"
                                :style="{ backgroundColor: rect.color }">
                                {{ rect.label }}
                            </div>

                            <!-- 调整大小的控制点 -->
                            <template v-if="selectedRect?.id === rect.id">
                                <div class="resize-handle nw"
                                    @mousedown.stop="startResize($event, rect, 'nw')"></div>
                                <div class="resize-handle n"
                                    @mousedown.stop="startResize($event, rect, 'n')"></div>
                                <div class="resize-handle ne"
                                    @mousedown.stop="startResize($event, rect, 'ne')"></div>
                                <div class="resize-handle e"
                                    @mousedown.stop="startResize($event, rect, 'e')"></div>
                                <div class="resize-handle se"
                                    @mousedown.stop="startResize($event, rect, 'se')"></div>
                                <div class="resize-handle s"
                                    @mousedown.stop="startResize($event, rect, 's')"></div>
                                <div class="resize-handle sw"
                                    @mousedown.stop="startResize($event, rect, 'sw')"></div>
                                <div class="resize-handle w"
                                    @mousedown.stop="startResize($event, rect, 'w')"></div>
                            </template>
                        </div>

                        <!-- 正在绘制的标注框 -->
                        <div v-if="isDrawing && currentRect"
                            class="annotation-box drawing"
                            :style="{
                                left: currentRect.x + 'px',
                                top: currentRect.y + 'px',
                                width: currentRect.width + 'px',
                                height: currentRect.height + 'px',
                                borderColor: currentRect.color,
                                backgroundColor: currentRect.color + '20'
                            }"></div>
                    </div>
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
                                    class="number-input"
                                    min="0" />
                            </div>

                            <div class="detail-row">
                                <label>Y：</label>
                                <input v-model.number="rect.y"
                                    type="number"
                                    @click.stop
                                    class="number-input"
                                    min="0" />
                            </div>

                            <div class="detail-row">
                                <label>宽度：</label>
                                <input v-model.number="rect.width"
                                    type="number"
                                    @click.stop
                                    class="number-input"
                                    min="1" />
                            </div>

                            <div class="detail-row">
                                <label>高度：</label>
                                <input v-model.number="rect.height"
                                    type="number"
                                    @click.stop
                                    class="number-input"
                                    min="1" />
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
import { ref } from 'vue'
import type { Rectangle, AnnotationData, Point } from '../types/annotation'

const fileInput = ref<HTMLInputElement | null>(null)
const imageContainer = ref<HTMLDivElement | null>(null)
const imageLoaded = ref(false)
const isDragging = ref(false)

const imageSrc = ref('')
const imageName = ref('')
const imageWidth = ref(0)
const imageHeight = ref(0)

const rectangles = ref<Rectangle[]>([])
const selectedRect = ref<Rectangle | null>(null)
const isDrawing = ref(false)
const startPoint = ref<Point | null>(null)
const currentRect = ref<Rectangle | null>(null)

// 拖拽相关状态
const isDraggingRect = ref(false)
const dragStartPos = ref<Point | null>(null)
const dragRectOriginal = ref<{ x: number; y: number } | null>(null)

// 调整大小相关状态
const isResizing = ref(false)
const resizeDirection = ref<string>('')
const resizeStartPos = ref<Point | null>(null)
const resizeRectOriginal = ref<Rectangle | null>(null)

// 生成随机颜色
const getRandomColor = () => {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE', '#FF69B4', '#20B2AA']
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
        imageSrc.value = e.target?.result as string
        imageLoaded.value = true
    }
    reader.readAsDataURL(file)
}

// 图片加载完成
const onImageLoad = (event: Event) => {
    const img = event.target as HTMLImageElement
    imageWidth.value = img.naturalWidth
    imageHeight.value = img.naturalHeight
}

// 获取鼠标在容器中的相对坐标
const getMousePos = (event: MouseEvent): Point => {
    if (!imageContainer.value) return { x: 0, y: 0 }
    const rect = imageContainer.value.getBoundingClientRect()
    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
    }
}

// 鼠标按下
const handleMouseDown = (event: MouseEvent) => {
    // 如果点击的是已有标注框，不创建新的
    if ((event.target as HTMLElement).classList.contains('annotation-box')) {
        return
    }

    const pos = getMousePos(event)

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
    const pos = getMousePos(event)

    // 处理拖拽移动标注框
    if (isDraggingRect.value && dragStartPos.value && dragRectOriginal.value && selectedRect.value) {
        const deltaX = pos.x - dragStartPos.value.x
        const deltaY = pos.y - dragStartPos.value.y
        selectedRect.value.x = dragRectOriginal.value.x + deltaX
        selectedRect.value.y = dragRectOriginal.value.y + deltaY
        return
    }

    // 处理调整大小
    if (isResizing.value && resizeStartPos.value && resizeRectOriginal.value && selectedRect.value) {
        const deltaX = pos.x - resizeStartPos.value.x
        const deltaY = pos.y - resizeStartPos.value.y

        const dir = resizeDirection.value

        // 根据拖拽方向调整标注框
        if (dir.includes('n')) {
            selectedRect.value.y = resizeRectOriginal.value.y + deltaY
            selectedRect.value.height = resizeRectOriginal.value.height - deltaY
        }
        if (dir.includes('s')) {
            selectedRect.value.height = resizeRectOriginal.value.height + deltaY
        }
        if (dir.includes('w')) {
            selectedRect.value.x = resizeRectOriginal.value.x + deltaX
            selectedRect.value.width = resizeRectOriginal.value.width - deltaX
        }
        if (dir.includes('e')) {
            selectedRect.value.width = resizeRectOriginal.value.width + deltaX
        }

        // 确保最小尺寸
        if (selectedRect.value.width < 10) {
            selectedRect.value.width = 10
            selectedRect.value.x = resizeRectOriginal.value.x
        }
        if (selectedRect.value.height < 10) {
            selectedRect.value.height = 10
            selectedRect.value.y = resizeRectOriginal.value.y
        }
        return
    }

    // 处理绘制新标注框
    if (!isDrawing.value || !startPoint.value || !currentRect.value) return

    const width = pos.x - startPoint.value.x
    const height = pos.y - startPoint.value.y

    currentRect.value.x = width < 0 ? pos.x : startPoint.value.x
    currentRect.value.y = height < 0 ? pos.y : startPoint.value.y
    currentRect.value.width = Math.abs(width)
    currentRect.value.height = Math.abs(height)
}

// 鼠标抬起
const handleMouseUp = () => {
    // 结束拖拽
    if (isDraggingRect.value) {
        isDraggingRect.value = false
        dragStartPos.value = null
        dragRectOriginal.value = null
        return
    }

    // 结束调整大小
    if (isResizing.value) {
        isResizing.value = false
        resizeDirection.value = ''
        resizeStartPos.value = null
        resizeRectOriginal.value = null
        return
    }

    // 结束绘制新标注框
    if (isDrawing.value && currentRect.value) {
        if (currentRect.value.width > 10 && currentRect.value.height > 10) {
            rectangles.value.push({ ...currentRect.value })
            selectedRect.value = rectangles.value[rectangles.value.length - 1]
        }
        isDrawing.value = false
        startPoint.value = null
        currentRect.value = null
    }
}

// 鼠标离开
const handleMouseLeave = () => {
    if (isDrawing.value || isDraggingRect.value || isResizing.value) {
        handleMouseUp()
    }
}

// 选择矩形
const selectRect = (rect: Rectangle) => {
    selectedRect.value = rect
}

// 开始拖拽标注框
const startDragRect = (event: MouseEvent, rect: Rectangle) => {
    selectedRect.value = rect
    isDraggingRect.value = true
    dragStartPos.value = getMousePos(event)
    dragRectOriginal.value = { x: rect.x, y: rect.y }
}

// 开始调整大小
const startResize = (event: MouseEvent, rect: Rectangle, direction: string) => {
    selectedRect.value = rect
    isResizing.value = true
    resizeDirection.value = direction
    resizeStartPos.value = getMousePos(event)
    resizeRectOriginal.value = { ...rect }
}

// 删除矩形
const deleteRect = (id: string) => {
    rectangles.value = rectangles.value.filter((rect) => rect.id !== id)
    if (selectedRect.value?.id === id) {
        selectedRect.value = null
    }
}

// 清除图片
const clearImage = () => {
    if (confirm('确定要清除当前图片和所有标注吗？')) {
        imageLoaded.value = false
        imageSrc.value = ''
        rectangles.value = []
        selectedRect.value = null
        imageName.value = ''
        imageWidth.value = 0
        imageHeight.value = 0
    }
}

// 导出标注
const exportAnnotations = (): AnnotationData | null => {
    if (!imageLoaded.value) return null

    return {
        imageName: imageName.value,
        imageWidth: imageWidth.value,
        imageHeight: imageHeight.value,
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
}

// 检查是否有图片
const hasImage = () => {
    return imageLoaded.value
}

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

.image-wrapper {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
}

.image-container {
    position: relative;
    max-width: 100%;
    max-height: 100%;
    cursor: crosshair;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
    border-radius: 4px;
    overflow: hidden;
}

.image-container img {
    display: block;
    max-width: 100%;
    max-height: calc(100vh - 120px);
    width: auto;
    height: auto;
    user-select: none;
    pointer-events: none;
}

.annotation-box {
    position: absolute;
    border: 2px solid;
    pointer-events: auto;
    cursor: move;
    transition: all 0.2s;
    box-sizing: border-box;
}

.annotation-box.drawing {
    border-style: dashed;
    pointer-events: none;
}

.annotation-box.active {
    border-width: 3px;
    box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.5);
}

.annotation-box:hover:not(.drawing) {
    opacity: 0.9;
    transform: scale(1.02);
}

.label-tag {
    position: absolute;
    top: -24px;
    left: 0;
    padding: 2px 8px;
    color: white;
    font-size: 12px;
    font-weight: bold;
    white-space: nowrap;
    border-radius: 3px 3px 0 0;
    user-select: none;
    pointer-events: none;
}

/* 调整大小的控制点 */
.resize-handle {
    position: absolute;
    width: 10px;
    height: 10px;
    background-color: #2196f3;
    border: 2px solid white;
    border-radius: 50%;
    z-index: 10;
}

.resize-handle:hover {
    background-color: #1976d2;
    transform: scale(1.3);
}

/* 四个角 */
.resize-handle.nw {
    top: -5px;
    left: -5px;
    cursor: nw-resize;
}

.resize-handle.ne {
    top: -5px;
    right: -5px;
    cursor: ne-resize;
}

.resize-handle.sw {
    bottom: -5px;
    left: -5px;
    cursor: sw-resize;
}

.resize-handle.se {
    bottom: -5px;
    right: -5px;
    cursor: se-resize;
}

/* 四条边 */
.resize-handle.n {
    top: -5px;
    left: 50%;
    transform: translateX(-50%);
    cursor: n-resize;
}

.resize-handle.s {
    bottom: -5px;
    left: 50%;
    transform: translateX(-50%);
    cursor: s-resize;
}

.resize-handle.w {
    top: 50%;
    left: -5px;
    transform: translateY(-50%);
    cursor: w-resize;
}

.resize-handle.e {
    top: 50%;
    right: -5px;
    transform: translateY(-50%);
    cursor: e-resize;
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
    flex-shrink: 0;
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
    flex-shrink: 0;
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

/* 滚动条样式 */
.annotations-list::-webkit-scrollbar {
    width: 8px;
}

.annotations-list::-webkit-scrollbar-track {
    background: #2d2d2d;
    border-radius: 4px;
}

.annotations-list::-webkit-scrollbar-thumb {
    background: #555;
    border-radius: 4px;
}

.annotations-list::-webkit-scrollbar-thumb:hover {
    background: #666;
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

    .canvas-area {
        background-color: #f8f8f8;
    }

    .annotations-list::-webkit-scrollbar-track {
        background: #f0f0f0;
    }

    .annotations-list::-webkit-scrollbar-thumb {
        background: #ccc;
    }

    .annotations-list::-webkit-scrollbar-thumb:hover {
        background: #bbb;
    }
}
</style>
