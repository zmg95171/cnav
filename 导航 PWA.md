



创建一个支持 **Supabase 云端同步**、**完全离线可用**且具备**图标本地缓存**功能的渐进式 Web 应用 (PWA) 导航工具的 PRD（产品需求文档）。

---

## 1. 产品概览

**产品名称：** CloudNav PWA

**目标：** 为用户提供一个轻量级、跨平台的书签/导航工具，支持极速的本地访问体验，同时确保数据在多端（通过 Supabase）实时同步。

---

## 2. 核心架构设计

为了实现“离线可用”与“云端同步”的平衡，推荐采用 **Offline-First（离线优先）** 架构。

- **前端框架：** React 或 Vue (使用 Vite PWA 插件)。
    
- **本地存储：** **IndexedDB** (推荐使用 `dexie.js` 库)，用于存储导航数据和图标的 Base64 码。
    
- **云端后端：** **Supabase** (PostgreSQL + Auth + Realtime)。
    
- **同步机制：** 利用 Service Worker 拦截请求，并在网络恢复时触发同步。
    

---

## 3. 功能需求

### 3.1 导航管理

- **增删改查 (CRUD)：** 用户可以添加 URL、标题、描述。
    
- **分类系统：** * 支持创建/编辑/删除分类。
    
    - **移动分类：** 支持拖拽或菜单选择来调整分类排序。
        
    - **移动导航：** 支持将导航项从分类 A 移动到分类 B。
        

### 3.2 离线能力与 PWA

- **静态资源缓存：** Service Worker 缓存 HTML/JS/CSS，确保无网打开。
    
- **离线数据操作：** * 在离线状态下，所有“增删改”操作先写入本地 **IndexedDB**。
    
    - 标记该记录状态为 `pending_sync`。
        
- **图标本地化：**
    
    - 获取网站 Favicon 后，将其转换为 **Base64** 字符串或存入 **Cache Storage**，确保离线时图标不显示空白。
        

### 3.3 Supabase 同步机制

- **实时更新：** 利用 Supabase Realtime 监听数据库变动。
    
- **双向同步逻辑：**
    
    1. **上传：** 当设备上线时，扫描 IndexedDB 中标记为 `pending_sync` 的记录并推送到 Supabase。
        
    2. **下载：** 比较本地与云端的 `updated_at` 时间戳，拉取最新修改。
        

---

## 4. 数据库设计 (Supabase/Postgres)

### 表 1：`categories` (分类表)

|**字段名**|**类型**|**说明**|
|---|---|---|
|`id`|uuid|主键|
|`user_id`|uuid|关联 Supabase Auth|
|`name`|text|分类名称|
|`order`|int|排序权重|
|`updated_at`|timestamp|用于同步判定|

### 表 2：`links` (导航项表)

|**字段名**|**类型**|**说明**|
|---|---|---|
|`id`|uuid|主键|
|`category_id`|uuid|外键关联分类|
|`title`|text|网站标题|
|`url`|text|网址|
|`icon_data`|text|**Base64 图标数据** (同步至云端确保多端一致)|
|`order`|int|在分类内的排序|
|`updated_at`|timestamp|用于同步判定|

---

## 5. 关键技术实现路径

### 5.1 图标获取与离线保存

1. 用户输入 URL。
    
2. 前端通过 API（如 `https://favicon.tsebrow.com/?url=...` 或自带后端代理）获取图标。
    
3. **关键点：** 使用 `canvas` 将图片画出并导出为 `data:image/png;base64`。
    
4. 将该字符串存入本地 IndexedDB，并同步至 Supabase。
    

### 5.2 移动分类 (拖拽实现)

- 推荐库：`dnd-kit` (React) 或 `vuedraggable` (Vue)。
    
- 逻辑：拖拽停止后，更新受影响项的 `order` 字段，并触发异步同步。
    

### 5.3 PWA 配置 (`manifest.json`)

JSON

```
{
  "name": "CloudNav",
  "short_name": "CloudNav",
  "display": "standalone",
  "start_url": "/",
  "background_color": "#ffffff",
  "icons": [ ... ]
}
```

---

## 6. 交互流程 (User Flow)

1. **首次登录：** 用户通过 Supabase Auth 登录，应用从云端拉取全量数据写入 IndexedDB。
    
2. **日常使用：** 用户添加导航 -> 数据立显（本地优先）-> 异步推送到 Supabase。
    
3. **离线状态：** 用户修改分类顺序 -> 修改存入本地 IndexedDB。
    
4. **重新上线：** Service Worker 触发 `sync` 事件 -> 本地修改批量更新至云端。
    

---

