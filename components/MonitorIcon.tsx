// One picture per monitor. Add a line here for a new monitor; anything unknown gets the default.
import {
  IconActivity,
  IconBell,
  IconBook,
  IconBrandWechat,
  IconBrowser,
  IconClock,
  IconDevices,
  IconDeviceTablet,
  IconFolder,
  IconListDetails,
  IconMail,
  IconMailbox,
  IconMapPin,
  IconMessageCircle,
  IconMessages,
  IconMessageSearch,
  IconServer,
  IconShieldLock,
  IconUserSquare,
  TablerIconsProps,
} from '@tabler/icons-react'

const ICONS: Record<string, (props: TablerIconsProps) => JSX.Element> = {
  controller: IconServer,
  registry: IconListDetails,
  auth: IconShieldLock,
  displayservice: IconDeviceTablet, // the e-ink screen
  locationservice: IconMapPin,
  wechatservice: IconBrandWechat,
  messageservice: IconMessages,
  notificationservice: IconBell,
  emailservice: IconMail,
  mailbox: IconMailbox,
  commentservice: IconMessageCircle,
  commentthread: IconMessageSearch,
  files: IconFolder,
  'files-p2p': IconDevices,
  timeservice: IconClock,
  pages: IconBrowser,
  blog: IconBook,
  resume: IconUserSquare,
}

export default function MonitorIcon({ id, ...props }: { id: string } & TablerIconsProps) {
  const Icon = ICONS[id] ?? IconActivity
  return <Icon aria-hidden stroke={1.8} {...props} />
}
