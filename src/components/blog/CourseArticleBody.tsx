import { buildArticleBlocks, type CourseArticleData } from '../../lib/courseArticleTemplate'
import { Markdown } from '../common/Markdown'
import { ArticleImage } from './ArticleImage'
import { ArticleCtaBar, ArticlePromos } from './ArticlePromos'
import { CourseArticleFacts } from './CourseArticleFacts'

/**
 * Body of a course article, built from the editor data: key-fact cards, then the text, with the
 * video section (when there is a video) as the player on one half and its text on the other, and
 * the promotional elements (CTA buttons, banners) and images where they were placed.
 * Shared by the public article page and the panel's preview.
 */
export function CourseArticleBody({ data }: { data: CourseArticleData }) {
  return (
    <>
      <CourseArticleFacts data={data} />
      {buildArticleBlocks(data).map((block, index) => {
        if (block.kind === 'markdown') {
          return (
            <Markdown
              key={index}
              content={block.content}
              className={[
                'blog-article-content',
                block.align ? `is-align-${block.align}` : '',
                block.closing ? 'blog-article-content--closing' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          )
        }
        if (block.kind === 'image') {
          return <ArticleImage key={index} block={block.image} data={data} />
        }
        if (block.kind === 'ctaBar') {
          return <ArticleCtaBar key={index} block={block.block} data={data} />
        }
        if (block.kind === 'promos') {
          return <ArticlePromos key={index} blocks={block.blocks} data={data} />
        }
        return (
          <section key={index} className="course-video-split">
            {/* A bare YouTube URL renders as the click-to-play player. */}
            <Markdown content={block.url} className="course-video-split__player" />
            <div className="course-video-split__text">
              {block.heading && <h2>{block.heading}</h2>}
              {block.text && (
                <Markdown
                  content={block.text}
                  className={`blog-article-content${block.align ? ` is-align-${block.align}` : ''}`}
                />
              )}
            </div>
          </section>
        )
      })}
    </>
  )
}
