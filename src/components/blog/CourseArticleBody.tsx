import { buildArticleBlocks, type CourseArticleData } from '../../lib/courseArticleTemplate'
import { Markdown } from '../common/Markdown'
import { CourseArticleFacts } from './CourseArticleFacts'

/**
 * Body of a course article, built from the editor data: key-fact cards, then the text, with the
 * video section (when there is a video) as the player on one half and its text on the other.
 * Shared by the public article page and the panel's preview.
 */
export function CourseArticleBody({ data }: { data: CourseArticleData }) {
  return (
    <>
      <CourseArticleFacts data={data} />
      {buildArticleBlocks(data).map((block, index) =>
        block.kind === 'markdown' ? (
          <Markdown key={index} content={block.content} className="blog-article-content" />
        ) : (
          <section key={index} className="course-video-split">
            {/* A bare YouTube URL renders as the click-to-play player. */}
            <Markdown content={block.url} className="course-video-split__player" />
            <div className="course-video-split__text">
              {block.heading && <h2>{block.heading}</h2>}
              {block.text && <Markdown content={block.text} className="blog-article-content" />}
            </div>
          </section>
        ),
      )}
    </>
  )
}
