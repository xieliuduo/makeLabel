export interface Rectangle {
  id: string
  x: number
  y: number
  width: number
  height: number
  label: string
  color: string
}

export interface AnnotationData {
  imageName: string
  imageWidth: number
  imageHeight: number
  rectangles: Rectangle[]
}

export interface Point {
  x: number
  y: number
}

