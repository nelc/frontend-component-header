import React from 'react';
import PropTypes from 'prop-types';
import Header from './Header';
import LearningHeader from './learning-header/LearningHeader';
import messages from './i18n/index';
import StudioHeader from './studio-header';
import {
  FxLearnerHeader, FxLearnerFooter, isFxLearnerTheme,
} from './fx-learner';

// Runtime switch: with `FX_LEARNER_THEME` on (MFE runtime config, per tenant) the stock headers are replaced
// by the NELC learner shell; with it off they render exactly as before. The flag is read on every render.
const SwitchableHeader = (props) => (
  isFxLearnerTheme() ? <FxLearnerHeader /> : <Header {...props} />
);

// The learner shell shows the course name only: `courseOrg` and `courseNumber` are not shown to learners.
// `learning` keeps the Lisan AI assistant and the help plugin slot the stock LearningHeader renders.
const SwitchableLearningHeader = ({ showUserDropdown = true, courseTitle = null, ...rest }) => (
  isFxLearnerTheme()
    ? <FxLearnerHeader showUserDropdown={showUserDropdown} courseTitle={courseTitle} learning />
    : <LearningHeader showUserDropdown={showUserDropdown} courseTitle={courseTitle} {...rest} />
);

SwitchableLearningHeader.propTypes = { showUserDropdown: PropTypes.bool, courseTitle: PropTypes.string };

export {
  SwitchableLearningHeader as LearningHeader,
  messages,
  StudioHeader,
  FxLearnerHeader,
  FxLearnerFooter,
  isFxLearnerTheme,
};

export default SwitchableHeader;
