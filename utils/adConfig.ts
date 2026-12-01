// Build-time ad configuration. Isolated in its own module so that the
// react-native-dotenv `@env` replacement happens here and tests can mock it.
import { ADMOB_BANNER_ID as BANNER_ID } from "@env";

export const ADMOB_BANNER_ID: string | undefined = BANNER_ID;
