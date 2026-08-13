import PropTypes from 'prop-types'
import CloudflareLogo from '../assets/providers/cloudflare-official.svg?react'
import GoogleLogo from '../assets/providers/google-logo-search-new-svgrepo-com.svg?react'
import ExpressTurnLogo from '../assets/providers/expressturn-logo21.svg?react'
import TwilioLogo from '../assets/providers/twilio-icon-svgrepo-com.svg?react'
// import IceCubeLogo from '../assets/icecube.svg?react'
import XirsysLogo from '../assets/providers/xirsys-logo.svg?react'
import MeteredLogo from '../assets/providers/metered-logo.png?react'
import RelLogo from '../assets/providers/elixir-webrtc.svg?react'
import StunnerLogo from '../assets/providers/stunner.svg?react'
import IcePerfLogoSide from '../assets/iceperfLogoSide.svg?react'
import TurnixLogo from '../assets/providers/turnix.svg?react'

// Scale by height only, letting width follow the SVG's own aspect ratio,
// and never let a logo grow wider than whatever container it's placed in.
const responsiveLogoStyle = (height) => ({ height, width: 'auto', maxWidth: '100%' });

export function ProviderLogo({ provider = '', height = null }) {
  switch (provider) {
    case 'cloudflare':
      return <CloudflareLogo style={responsiveLogoStyle(height)} />
    case 'google':
      return <GoogleLogo style={responsiveLogoStyle(height)} />
    case 'expressturn':
      return <ExpressTurnLogo style={responsiveLogoStyle(height)} />
    case 'twilio':
      return <TwilioLogo style={responsiveLogoStyle(height)} />
    case 'xirsys':
      return <XirsysLogo style={responsiveLogoStyle(height)} />
    case 'metered':
        return <img src={MeteredLogo} style={{ ...responsiveLogoStyle(height), maxHeight: '100%' }} />
    case 'rel':
    case 'elixir':
        return <RelLogo style={responsiveLogoStyle(height)} />
    case 'stunner':
        return <StunnerLogo style={responsiveLogoStyle(height)} />
    case 'turnix':
        return <TurnixLogo style={responsiveLogoStyle(height)} />
    case 'turnwebrtc':
    default:
      // return <IceCubeLogo height={height} />
      return <IcePerfLogoSide style={responsiveLogoStyle(height)} />
  }
}

ProviderLogo.propTypes = {
  provider: PropTypes.string,
  height: PropTypes.string,
};
