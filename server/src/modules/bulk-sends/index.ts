import { Hono } from 'hono'
import type IBulkSendService from './services/interfaces/bulk-send-service'
import { BulkImagesRequest, CreateBulkSendRequest, PreviewRequest, TemplateRequest } from './dtos/requests/bulk-send.request'
import { list } from '../messages/helpers/message.helper'

// "Gửi hàng loạt". Templates are shared by every account: mounted at the root
export const bulkTemplateRoutes = (bulk: IBulkSendService) =>
  new Hono()
    .get('/bulk-templates', (c) => c.json(bulk.templates()))
    .post('/bulk-templates', async (c) => c.json(bulk.createTemplate(TemplateRequest.parse(await c.req.json()))))
    .put('/bulk-templates/:id', async (c) => {
      bulk.updateTemplate(Number(c.req.param('id')), TemplateRequest.parse(await c.req.json()))
      return c.body(null, 204)
    })
    .delete('/bulk-templates/:id', (c) => {
      bulk.removeTemplate(Number(c.req.param('id')))
      return c.body(null, 204)
    })

// Runs: mounted under /accounts/:accountId. Progress goes out on /events as "bulk_sends".
export const bulkSendRoutes = (bulk: IBulkSendService) =>
  new Hono()
    .get('/bulk-sends', (c) => c.json(bulk.list(c.req.param('accountId')!)))
    .get('/bulk-sends/:id/recipients', (c) => c.json(bulk.recipients(c.req.param('accountId')!, Number(c.req.param('id')))))
    .post('/bulk-sends/preview', async (c) => c.json(bulk.preview(c.req.param('accountId')!, PreviewRequest.parse(await c.req.json()))))
    .post('/bulk-sends', async (c) => {
      if (!c.req.header('content-type')?.startsWith('multipart/')) return c.json(bulk.create(c.req.param('accountId')!, CreateBulkSendRequest.parse(await c.req.json())))
      // with photos: the run as "data" JSON, the photos as the chat's "files" + "dims"
      const form = await c.req.parseBody({ all: true })
      const run = CreateBulkSendRequest.parse(JSON.parse(String(form.data)))
      const { files, dims } = BulkImagesRequest.parse({ files: list(form.files), dims: typeof form.dims === 'string' ? JSON.parse(form.dims) : undefined })
      const images = await Promise.all(
        files.map(async (f, i) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()), width: dims[i]?.width ?? null, height: dims[i]?.height ?? null })),
      )
      return c.json(bulk.create(c.req.param('accountId')!, run, images))
    })
    .post('/bulk-sends/:id/:action{pause|resume|cancel}', (c) => {
      bulk[c.req.param('action') as 'pause' | 'resume' | 'cancel'](c.req.param('accountId')!, Number(c.req.param('id')))
      return c.body(null, 204)
    })
