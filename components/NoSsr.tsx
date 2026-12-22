import dynamic from 'next/dynamic'
import React from 'react'

const NoSsr = (props: {
  children:
    | string
    | number
    | boolean
    | React.ReactElement<any, string | React.JSXElementConstructor<any>>
    | Iterable<React.ReactNode>
    | React.ReactPortal
    | React.PromiseLikeOfReactNode
    | null
    | undefined
}) => <React.Fragment>{props.children}</React.Fragment>

// shown from the server until the client has rendered
const Loading = () => (
  <div className="ut-col ut-stack ut-loading" role="status" aria-busy="true" aria-label="Loading">
    <div className="lt-skeleton" style={{ height: 96 }} />
    <div className="lt-skeleton" style={{ height: 320 }} />
  </div>
)

export default dynamic(() => Promise.resolve(NoSsr), {
  ssr: false,
  loading: Loading,
})
