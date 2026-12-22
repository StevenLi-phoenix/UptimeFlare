import { Group, Image } from '@mantine/core'
import classes from '@/styles/Header.module.css'
import { pageConfig } from '@/uptime.config'
import { PageConfigLink } from '@/types/config'
import { useTranslation } from 'react-i18next'
import { IconBrandGithub, IconFileText, IconHistory } from '@tabler/icons-react'

export default function Header({ style }: { style?: React.CSSProperties }) {
  const { t } = useTranslation('common')
  const linkToElement = (link: PageConfigLink, i: number) => {
    // GitHub's mark says it alone; other links keep their word beside an icon
    const github = link.link.startsWith('https://github.com/')
    const Icon = github ? IconBrandGithub : link.link === '/incidents' ? IconHistory : IconFileText
    return (
      <a
        key={i}
        href={link.link}
        target={link.link.startsWith('/') ? undefined : '_blank'}
        className={classes.link}
        data-active={link.highlight}
        aria-label={github ? link.label : undefined}
        title={github ? link.label : undefined}
        aria-current={link.link === location.pathname ? 'page' : undefined}
      >
        <Icon aria-hidden size={18} stroke={1.8} />
        {!github && link.label}
      </a>
    )
  }

  const links = [{ label: t('Incidents'), link: '/incidents' }, ...(pageConfig.links || [])]

  return (
    <header className={classes.header} style={style}>
      <div className={classes.inner}>
        <div>
          <a
            href={location.pathname == '/' ? 'https://github.com/lyc8503/UptimeFlare' : '/'}
            target={location.pathname == '/' ? '_blank' : undefined}
          >
            {pageConfig.logo ? (
              <Image
                src={pageConfig.logo}
                h={40}
                w={{ base: 140, sm: 190 }}
                fit="contain"
                alt="logo"
              />
            ) : (
              <span className="lt-wordmark">status</span>
            )}
          </a>
        </div>

        <Group gap={5} visibleFrom="sm">
          {links?.map(linkToElement)}
        </Group>

        <Group gap={5} hiddenFrom="sm">
          {links?.filter((link) => link.highlight || link.link.startsWith('/')).map(linkToElement)}
        </Group>
      </div>
    </header>
  )
}
