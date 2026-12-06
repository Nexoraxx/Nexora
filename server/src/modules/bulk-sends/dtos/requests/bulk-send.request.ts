import { z } from 'zod'
import { problemsIn } from '../../helpers/template.helper'
import { MAX_IMAGES } from '../../constants/bulk-send.constant'
import { SendAttachmentsRequest } from '../../../messages/dtos/requests/message.request'

// as Zalo PC's message box: up to 2800 UTF-8 bytes, line breaks as \n. Unknown {{keys}} and filters are refused so a
// customer never reads "{{nmae}}"
const Body = z
  .string()
  .transform((s) => s.replace(/\r\n/g, '\n').trim())
  .refine((s) => s.length > 0, 'Nhập nội dung tin nhắn')
  .refine((s) => Buffer.byteLength(s) <= 2800, 'Bạn đã nhập quá số kí tự cho phép')
  .superRefine((s, ctx) => {
    for (const message of problemsIn(s)) ctx.addIssue({ code: 'custom', message })
  })

export const TemplateRequest = z.object({ name: z.string().trim().min(1, 'Nhập tên mẫu').max(60), body: Body })
export type TemplateRequest = z.infer<typeof TemplateRequest>

export const SpeedEnum = z.enum(['fast', 'normal', 'safe'])
export type Speed = z.infer<typeof SpeedEnum>

export const PreviewRequest = z.object({ body: Body, userIds: z.array(z.string()).min(1, 'Chọn ít nhất một người nhận') })
export type PreviewRequest = z.infer<typeof PreviewRequest>
// name: the template's, shown in the list of runs
export const CreateBulkSendRequest = PreviewRequest.extend({
  name: z.string().trim().min(1).max(60),
  speed: SpeedEnum.optional().default('normal'),
})
export type CreateBulkSendRequest = z.infer<typeof CreateBulkSendRequest>

// the photos of a run, picked like the chat's (multipart "files" + "dims"); the rest of the run comes as "data" JSON
export const BulkImagesRequest = z.object({
  files: z.array(z.instanceof(File).refine((f) => f.type.startsWith('image/'), 'Chỉ gửi kèm được ảnh')).max(MAX_IMAGES, `Tối đa ${MAX_IMAGES} ảnh`),
  dims: SendAttachmentsRequest.shape.dims,
})
