/**
 * Minimal typings for the subset of the Figma Plugin API this plugin uses, so the
 * repo typechecks without extra packages. For full coverage install
 * `@figma/plugin-typings` and replace this file.
 */

interface RGBA { r: number; g: number; b: number; a: number }
interface VariableAlias { type: 'VARIABLE_ALIAS'; id: string }
type VariableValue = RGBA | number | string | boolean | VariableAlias;
type VariableResolvedDataType = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';

interface VariableCollection {
  readonly id: string;
  name: string;
  readonly modes: { modeId: string; name: string }[];
  renameMode(modeId: string, name: string): void;
  addMode(name: string): string;
}

interface Variable {
  readonly id: string;
  name: string;
  description: string;
  scopes: string[];
  readonly variableCollectionId: string;
  readonly resolvedType: VariableResolvedDataType;
  readonly valuesByMode: Record<string, VariableValue>;
  setValueForMode(modeId: string, value: VariableValue): void;
  remove(): void;
}

interface FontName { family: string; style: string }

interface TextStyle {
  readonly id: string;
  name: string;
  description: string;
  fontName: FontName;
  fontSize: number;
  lineHeight: { unit: 'PIXELS' | 'PERCENT'; value: number } | { unit: 'AUTO' };
  letterSpacing: { unit: 'PIXELS' | 'PERCENT'; value: number };
  remove(): void;
}

interface PluginAPI {
  readonly root: { getPluginData(key: string): string; setPluginData(key: string, value: string): void };
  readonly ui: { postMessage(msg: unknown): void; onmessage: ((msg: any) => void) | undefined };
  readonly variables: {
    getLocalVariableCollectionsAsync(): Promise<VariableCollection[]>;
    getLocalVariablesAsync(type?: VariableResolvedDataType): Promise<Variable[]>;
    createVariableCollection(name: string): VariableCollection;
    createVariable(name: string, collection: VariableCollection, type: VariableResolvedDataType): Variable;
    createVariableAlias(variable: Variable): VariableAlias;
  };
  showUI(html: string, options?: { width?: number; height?: number; themeColors?: boolean; title?: string }): void;
  getLocalTextStylesAsync(): Promise<TextStyle[]>;
  createTextStyle(): TextStyle;
  loadFontAsync(font: FontName): Promise<void>;
  listAvailableFontsAsync(): Promise<{ fontName: FontName }[]>;
  notify(message: string, options?: { error?: boolean; timeout?: number }): void;
  closePlugin(message?: string): void;
}

declare const figma: PluginAPI;
declare const __html__: string;
