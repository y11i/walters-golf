import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import url from '../models/alpine.glb?url'
const loader = new GLTFLoader()
export const models = {}
export async function loadModels() {
  const { scene } = await loader.loadAsync(url)
  scene.traverse((item) => {
    if (item.isMesh) models[item.name] = item.geometry
  })
}
