import {
  fillPromoMarkdown,
  fillPromoText,
  imageSide,
  imageSideText,
  MAX_WIDTH_WITH_TEXT,
  type CourseArticleData,
  type ImageBlock,
} from '../../lib/courseArticleTemplate'
import { clampImageWidth } from '../../lib/inlineImage'
import { Markdown } from '../common/Markdown'

/**
 * An image placed in a course article's section (the panel's "+ Imagen" block): on the left, in
 * the centre or on the right, at the width chosen (percentage of the text column). On the left
 * or right it can carry a text, shown in the rest of the row beside it; on phones the two stack.
 */
export function ArticleImage({ block, data }: { block: ImageBlock; data: CourseArticleData }) {
  const side = imageSide(block)
  const text = imageSideText(block)
  const width = clampImageWidth(block.width)
  const caption = block.caption.trim()
  const figure = (shownWidth: number) => (
    <figure className={`article-image article-image--${side}`} style={{ width: `${shownWidth}%` }}>
      <img src={block.imageUrl} alt={fillPromoText(block.alt, data)} loading="lazy" />
      {caption && <figcaption>{fillPromoText(caption, data)}</figcaption>}
    </figure>
  )

  if (!text) return figure(width)

  return (
    <div className={`article-image-split article-image-split--${side}`}>
      {figure(Math.min(width, MAX_WIDTH_WITH_TEXT))}
      <Markdown
        content={fillPromoMarkdown(text, data)}
        className="blog-article-content article-image-split__text"
      />
    </div>
  )
}
