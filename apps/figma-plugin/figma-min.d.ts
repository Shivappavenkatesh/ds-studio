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

interface SolidPaint {
  type: 'SOLID';
  color: { r: number; g: number; b: number };
  opacity?: number;
  boundVariables?: { color?: VariableAlias };
}

interface BaseSceneNode {
  readonly id: string;
  readonly type: string;
  name: string;
  x: number;
  y: number;
  readonly width: number;
  readonly height: number;
  remove(): void;
}

interface TextNode extends BaseSceneNode {
  readonly type: 'TEXT';
  characters: string;
  fontName: FontName;
  fontSize: number;
  lineHeight: { unit: 'PIXELS' | 'PERCENT'; value: number } | { unit: 'AUTO' };
  fills: SolidPaint[];
  textAutoResize: 'NONE' | 'WIDTH_AND_HEIGHT' | 'HEIGHT' | 'TRUNCATE';
  layoutSizingHorizontal: 'FIXED' | 'HUG' | 'FILL';
  resize(width: number, height: number): void;
  setTextStyleIdAsync(styleId: string): Promise<void>;
}

interface FrameLikeNode extends BaseSceneNode {
  description: string;
  layoutMode: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
  primaryAxisSizingMode: 'FIXED' | 'AUTO';
  counterAxisSizingMode: 'FIXED' | 'AUTO';
  primaryAxisAlignItems: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
  counterAxisAlignItems: 'MIN' | 'CENTER' | 'MAX' | 'BASELINE';
  paddingLeft: number;
  paddingRight: number;
  paddingTop: number;
  paddingBottom: number;
  itemSpacing: number;
  fills: SolidPaint[];
  strokes: SolidPaint[];
  strokeWeight: number;
  strokeAlign: 'INSIDE' | 'OUTSIDE' | 'CENTER';
  strokeTopWeight: number;
  strokeBottomWeight: number;
  strokeLeftWeight: number;
  strokeRightWeight: number;
  layoutSizingHorizontal: 'FIXED' | 'HUG' | 'FILL';
  cornerRadius: number;
  readonly children: ReadonlyArray<SceneNode>;
  readonly boundVariables?: Record<string, VariableAlias | VariableAlias[] | undefined>;
  layoutGrids: { pattern: 'COLUMNS'; alignment: 'STRETCH'; gutterSize: number; count: number; offset: number; visible: boolean; color: RGBA }[];
  appendChild(child: SceneNode): void;
  resize(width: number, height: number): void;
  resizeWithoutConstraints(width: number, height: number): void;
  setBoundVariable(field: 'topLeftRadius' | 'topRightRadius' | 'bottomLeftRadius' | 'bottomRightRadius' | 'width' | 'height', variable: Variable | null): void;
  setExplicitVariableModeForCollection(collection: VariableCollection, modeId: string): void;
  getPluginData(key: string): string;
  setPluginData(key: string, value: string): void;
}

interface FrameNode extends FrameLikeNode {
  readonly type: 'FRAME';
}
interface RectangleNode extends BaseSceneNode {
  readonly type: 'RECTANGLE';
  fills: SolidPaint[];
  strokes: SolidPaint[];
  strokeWeight: number;
  strokeAlign: 'INSIDE' | 'OUTSIDE' | 'CENTER';
  cornerRadius: number;
  layoutSizingHorizontal: 'FIXED' | 'HUG' | 'FILL';
  readonly boundVariables?: Record<string, VariableAlias | VariableAlias[] | undefined>;
  resize(width: number, height: number): void;
  setBoundVariable(field: 'topLeftRadius' | 'topRightRadius' | 'bottomLeftRadius' | 'bottomRightRadius' | 'width' | 'height', variable: Variable | null): void;
}
interface ComponentNode extends FrameLikeNode {
  readonly type: 'COMPONENT';
  createInstance(): InstanceNode;
}
interface InstanceNode extends FrameLikeNode {
  readonly type: 'INSTANCE';
}
interface ComponentSetNode extends FrameLikeNode {
  readonly type: 'COMPONENT_SET';
}
type SceneNode = ComponentNode | ComponentSetNode | InstanceNode | TextNode | FrameNode | RectangleNode;

interface PageNode {
  readonly id: string;
  readonly type: 'PAGE';
  name: string;
  readonly children: ReadonlyArray<SceneNode>;
  appendChild(child: SceneNode): void;
  loadAsync(): Promise<void>;
}

interface PluginAPI {
  readonly root: { readonly name: string; readonly children: ReadonlyArray<PageNode>; getPluginData(key: string): string; setPluginData(key: string, value: string): void };
  readonly ui: { postMessage(msg: unknown): void; onmessage: ((msg: any) => void) | undefined };
  readonly variables: {
    getLocalVariableCollectionsAsync(): Promise<VariableCollection[]>;
    getLocalVariablesAsync(type?: VariableResolvedDataType): Promise<Variable[]>;
    createVariableCollection(name: string): VariableCollection;
    createVariable(name: string, collection: VariableCollection, type: VariableResolvedDataType): Variable;
    createVariableAlias(variable: Variable): VariableAlias;
    setBoundVariableForPaint(paint: SolidPaint, field: 'color', variable: Variable): SolidPaint;
  };
  createPage(): PageNode;
  createComponent(): ComponentNode;
  createFrame(): FrameNode;
  createRectangle(): RectangleNode;
  createText(): TextNode;
  combineAsVariants(nodes: ComponentNode[], parent: PageNode): ComponentSetNode;
  setCurrentPageAsync(page: PageNode): Promise<void>;
  readonly viewport: { scrollAndZoomIntoView(nodes: ReadonlyArray<SceneNode>): void };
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

declare function setTimeout(callback: () => void, ms?: number): number;
