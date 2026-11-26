# Web 3DGS 技术调研（2026-11）

本文记录 `web-3DGS` 升级到最新一代浏览器 3D Gaussian Splatting（3DGS）引擎时的技术判断、采用范围和验证方式。目标不是罗列论文，而是回答三个问题：

1. 2026 年浏览器端 3DGS 的关键性能抓手是什么？
2. PlayCanvas 与 Spark/Three.js 两条路径各自应该用什么能力？
3. 本项目做了哪些具体升级，哪些还没有做？

## 1. 结论摘要

- **渲染后端**：PlayCanvas 2.19 起提供基于 compute shader 的 WebGPU GSplat 渲染器（GPU 剔除、投影、radix sort），在 10M+ splat 场景中相对 WebGL2 可达数倍帧率提升；2.24 仍是当前主线。Spark 2.x 坚持 WebGL2 + Three.js，以 LoD splat 树、`.rad` 分页流式和虚拟 splat 显存换取格式广度与 Three.js 组合能力。
- **加载与 LOD**：胜负手已经从"单文件压缩率"转向"流式 LOD + 预算控制"。PlayCanvas 的 Streamed SOG（splat-transform 生成多级 LOD 并分块）按设备预算渐进细化；Spark 的 RAD 分页与 `lodSplatCount`/`lodSplatScale`/`lodRenderScale` 做同类事情。
- **本项目的选择**：保留双后端；PlayCanvas 走 `auto`/`compute`/`gpu`/`cpu` + `splatBudgetMode` + `lodRange*`；Spark 走 LoD 预算 + 按需渲染（`renderMode: 'on-demand'`）+ 新的 LOD/fetcher 参数。两条路径都输出 FPS/frame time 指标，便于后续接自适应质量。
- **未采用**：没有把 three.js 切到 `WebGPURenderer`（Spark 仍以 `WebGLRenderer` 为输入），没有引入新的第三方渲染器，也没有在 CI 中做真实 GPU 基准；这些留待浏览器端 Playwright/基准测试补齐。

## 2. 2026 年浏览器 3DGS 的技术版图

### 2.1 文件格式与压缩

| 格式 | 特点 | 适用路径 |
| --- | --- | --- |
| `.ply` / `.compressed.ply` | 事实标准，兼容性最好；compressed PLY 用 chunk + 量化降低体积 | 两条路径均可 |
| SOG / SOGS | PlayCanvas 主导，借用图像压缩（WebP/纹理）与空间排序；Streamed SOG 在其上做 LOD + 分块 | PlayCanvas |
| `.spz` | Niantic 主导的高压缩比格式，约为 PLY 的 1/10；Spark 2.4 支持 v4 读取 | Spark（PlayCanvas 2.21+ 也有解析器） |
| `.rad` | Spark 的分页流式格式，支持按需抓取 chunk + 虚拟 splat 分页 | Spark paged |
| `.splat` / `.ksplat` | 早期/第三方格式，兼容性优先 | Spark |

压缩研究已从"统一量化"转向"结构化 + 码率分配"：pruning、标量/向量量化、结构化 Gaussian 布局、八叉树 LOD 等组合使用（见 Compression in 3DGS 综述）。对 Web 交付而言，**格式本身不是瓶颈，能否按设备预算只下载/解码需要的 LOD 才是**。

### 2.2 LOD 与流式

- **Octree-GS / LoD-structured 3DGS**：把场景组织成八叉树/LOD 层级，按视距选择不同精度，保证远近一致的实时渲染。PlayCanvas 的 GSplat octree 与 Spark 的 LoD splat tree 都是这一思路的工程化实现。
- **Streamed SOG**：`splat-transform` 先对场景多次 decimate 生成 LOD，再按空间分块。查看器先取最低 LOD，随后按预算渐进加载更细层；PlayCanvas 2.23.2 进一步把 LOD 流式改为"整个视野从粗到细"。
- **Spark RAD paging**：`.rad` + `FetchSource` 按需抓取 chunk，`maxPagedSplats` 用固定 GPU 显存分配承载超大场景；2.4 把分页读取抽象成可替换的数据源（内存/URL/自定义）。
- **自适应码率/流式研究**：TIGAS 等工作把 HTTP 自适应流式（ABR）引入 3DGS，按视点轨迹和带宽选择 chunk；这与浏览器端的 LOD 预算控制是同一问题的不同层。

### 2.3 渲染与排序

- **WebGPU compute**：PlayCanvas 2.19 的 compute 渲染器把 culling、projection、radix sort 放到 compute shader，顶点/片元只负责最终光栅化；官方数据在 Apple M4 Max 上 10M splat 约 124 fps（WebGL2 约 48 fps），35M 时约 75.8 vs 13.3 fps；iPhone 13 Pro Max 上约 2 倍。后续 2.20 加入 hybrid raster + compute projector、foveated contribution culling，2.24 继续修排序/精度/显存问题。
- **GPU sort vs CPU sort**：WebGL2 仍依赖 CPU 排序或 GPU-sort 的变体；WebGPU 的 compute/GPU-sort 在高 splat 数下优势明显，但低端设备/小场景未必。`auto` 在 WebGPU 上选择 GPU-sort 光栅化，`compute` 需要显式开启。
- **Spark/Three.js**：Spark 用 WebGL2 的 instancing + 自研排序/LoD 系统，优势是格式覆盖、动态 splat 编辑、与 Three.js 场景融合；2.3 引入按需渲染，2.4 优化动画期间的重复排序与 RAD 解码。
- **Three.js 0.187**：`WebGLRenderer` 仍是 Spark 的输入；`WebGPURenderer` + TSL 已可用，但把 Spark 迁到 WebGPU 不是当前版本的官方路径，收益/风险比不佳。

## 3. 引擎版本与能力对照

| 能力 | PlayCanvas 2.24.3 | Spark 2.4.0 | Three.js 0.187 |
| --- | --- | --- | --- |
| 主要后端 | WebGPU / WebGL2 | WebGL2 | WebGL2 / WebGPU |
| GSplat 渲染 | auto / compute / GPU-sort / CPU-sort | 自研 LoD 渲染器 | 由 Spark 提供 |
| LOD | octree + `lodBaseDistance`/`lodMultiplier` + `lodRangeMin/Max` | LoD splat tree + `lodSplatCount`/`lodSplatScale`/`lodRenderScale` | — |
| 流式 | Streamed SOG（LOD 分块） | `.rad` paged + virtual paging | — |
| 预算控制 | `splatBudget` + `splatBudgetMode`（target/limit） | `lodSplatCount` + `lodSplatScale` | — |
| 排序 | GPU radix sort（compute/GPU-sort） | 自研排序（worker） | — |
| 按需渲染 | PlayCanvas app 自带 dirty 机制 | `onDirty` + `renderMode: 'on-demand'` | — |
| 指标 | `app.stats.frame`（fps/ms） | 自算渲染 FPS | — |

版本事实：npm registry 在 2026-11-26 返回 `three@0.187.0`、`playcanvas@2.24.3`、`@sparkjsdev/spark@2.4.0`；Spark 2.4 的 `peerDependencies.three` 为 `>=0.180.0`，因此 three 0.187 兼容。

## 4. 本项目采用的优化

### 4.1 依赖升级

- `three` `0.180.0 → 0.187.0`
- `playcanvas` `2.18.1 → 2.24.3`
- `@sparkjsdev/spark` `2.0.0 → 2.4.0`

### 4.2 PlayCanvas 路径

- 移除已废弃的 `unified` 选项/状态（2.19 起默认 unified，2.20 起不再需要显式开启）。
- 新增并透传 `splatBudgetMode: 'target' | 'limit'`、`lodRangeMin`、`lodRangeMax`、`minPixelSize`。
- 渲染模式保留 `auto`/`compute`/`gpu`/`cpu`，并在 metrics 中区分**请求模式**与**解析后模式**（`currentRenderer` 在 2.24 是数字，不再是带 `name` 的对象）。
- metrics 增加 FPS、frame time、budget、budget mode，并正确报告 WebGPU 是否真正启用。
- 生命周期补强：`dispose()` 幂等、递增 `loadToken` 使在途加载失效、`boot()` 期间 dispose 不会遗留 app。

### 4.3 Spark 路径

- 新增 `renderMode: 'continuous' | 'on-demand'`。`on-demand` 使用 SparkRenderer 的 `onDirty`、OrbitControls 的 `change` 事件以及显式 `requestRender()`，静止时不再每帧渲染。
- 新增 `lodTraverseMode`、`numLodFetchers`、`maxPagedSplats`（向上取整到 65536 的倍数），并透传给 SparkRenderer。
- metrics 增加 FPS、budget、render mode、LOD traverse mode。
- 生命周期补强：`dispose()` 幂等、`controls.dispose()`、`loadToken` 失效在途加载、失败时销毁局部 `SplatMesh`、`loadFile()` 读取失败也发 error 事件。
- 状态中记录新选项，保证 preset/share 往返不丢配置。

### 4.4 质量档位与演示

- `performance` / `balanced` / `quality` 三档改用 `splatBudgetMode` 与 `minPixelSize` 表达差异，不再输出废弃的 `unified`。
- Demo 增加 budget mode 选择；Spark demo 默认 `on-demand`；修复 Spark 画布缺失 CSS 尺寸导致的 HiDPI 裁剪；滑块改为 `input` 时 `capture:false`、`change` 时提交一次历史，避免一次拖动写满 undo 栈。

## 5. 迁移注意

- PlayCanvas 的 `unified` 选项已移除。2.19 起 unified 为默认且 2.20 起不再需要显式开启；旧 state 中携带 `unified` 不会报错，但不会再影响渲染。
- PlayCanvas `metrics.mode` 现在是**解析后**的渲染模式（`auto`/`compute`/`gpu`/`cpu`），请求值放在 `metrics.rendererMode`；`currentRenderer` 在 2.24 是数字而不是带 `name` 的对象。
- PlayCanvas `splatBudget` 现在由 `splatBudgetMode` 决定语义；如果宿主依赖"预算即上限"的旧行为，应显式传 `splatBudgetMode: 'limit'`。
- Spark state 新增 `renderMode`、`lodTraverseMode`、`numLodFetchers`、`maxPagedSplats`；旧 preset/分享 state 缺这些字段时会回落到默认值。
- Spark `renderMode` 默认仍是 `continuous`，避免改变既有应用行为；展示/巡检类应用建议显式改为 `on-demand`。

## 6. 调优建议

1. **优先保证首帧**：流式场景先看最低 LOD，再按预算细化；不要用"一次性加载全部 splat"作为默认。
2. **预算按设备分档**：桌面 2.5M–4M，移动 1M–1.5M，低端 500K–1M；PlayCanvas `target` 适合"尽量填满预算"，`limit` 适合"距离决定细节、预算只兜底"。
3. **WebGPU 先 `auto` 再 `compute`**：`auto` 在 WebGPU 上选 GPU-sort 光栅化，兼容性最好；确认设备/驱动后，大场景再显式 `compute`。
4. **LOD 范围是质量/流量旋钮**：`lodRangeMin` 拉高可避免下载最细层，`lodRangeMax` 拉低可限制远处精度；两者应按场景尺度和带宽调。
5. **静止场景用 on-demand**：Spark 的 `on-demand` 对巡检/展示类应用收益最大；自动旋转、动画、持续编辑时使用 `continuous`。
6. **用 FPS/frame time 驱动自适应**：当前库已输出指标，下一步应在宿主层做预算/分辨率/渲染模式的滞回控制，而不是固定档位。

## 7. 验证与后续

已执行：

- `npm test`：212 个测试通过（新增 engine options 测试）。
- `npm run check`：全部源文件语法检查通过。
- `npm run prepare:pages` + `npm run verify:pages`：Pages 静态产物校验通过（包含 Spark 2.4 的 `Pass.js` 依赖与新 worker source map）。
- `npm pack --dry-run`：111 个文件，约 898 KB tarball / 1.6 MB 解包（本机 npm cache 权限问题需用临时 cache 复现）。
- `tsc --noEmit`（TypeScript 7.0.2）对覆盖新选项的消费者文件通过，确认 `.d.ts` 与运行时一致。

尚未执行、建议补齐：

- 浏览器端 Playwright 冒烟：打开 `/` 与 `/spark.html`，断言零 console error、canvas 尺寸正确、非空像素。
- 真实 GPU 基准：1M/5M/20M splat，`auto` vs `compute`，`target` vs `limit`，`continuous` vs `on-demand`，记录首帧时间、稳态 FPS、显存。
- 自适应质量控制：基于 `metrics.fps/frameTime` 的预算/渲染模式滞回，需在真实设备上标定阈值。

## 8. 参考

- PlayCanvas: New in SuperSplat: WebGPU and Streaming Bring Huge Performance Wins — https://blog.playcanvas.com/new-in-supersplat-webgpu-and-streaming-bring-huge-performance-wins/
- PlayCanvas Engine releases（2.19–2.24）— https://github.com/playcanvas/engine/releases
- PlayCanvas SOG format — https://blog.playcanvas.com/playcanvas-open-sources-sog-format-for-gaussian-splatting/
- Spark releases（2.0–2.4）— https://github.com/sparkjsdev/spark/releases
- Spark documentation — https://sparkjs.dev/
- Three.js releases — https://github.com/mrdoob/three.js/releases
- Octree-GS: LOD-structured 3D Gaussians — https://github.com/city-super/Octree-GS
- Compression in 3D Gaussian Splatting: A Survey — https://centralesupelec.hal.science/hal-05561474v1/file/TCSVT_3DGS%20Compression_Survey.pdf
- TIGAS: Thin-Client Interactive Gaussian Adaptive Streaming — https://dl.acm.org/doi/abs/10.1145/3767308.3836301
