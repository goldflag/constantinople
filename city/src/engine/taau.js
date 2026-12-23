// three.js r188, examples/jsm/tsl/display/TAAUNode.js (MIT licence, three.js authors), with changes: see "Changed for this project".
import { HalfFloatType, Vector2, RenderTarget, RendererUtils, QuadMesh, NodeMaterial, Node, NodeUpdateType, Matrix4 } from 'three/webgpu';
import { bool, float, Fn, If, texture, uniform, uv, vec2, vec4, luminance, convertToTexture, passTexture, velocity, ivec2, mix, context, OnBeforeRenderPipeline, OnAfterRenderPipeline, safeHalfFloat } from 'three/tsl';
import { clipAABB, flickerReduction, sampleCurrentDepth } from 'three/addons/tsl/utils/TAAUtils.js';
import { haltonSequence } from 'three/addons/math/Halton.js';
import { Reprojection } from 'three/addons/utils/Reprojection.js';

const _quadMesh = /*@__PURE__*/ new QuadMesh();
const _size = /*@__PURE__*/ new Vector2();
const _jitterMatrix = /*@__PURE__*/ new Matrix4();

let _rendererState;


/**
 * A special node that performs Temporal Anti-Aliasing Upscaling (TAAU).
 *
 * Like TRAA, the node accumulates jittered samples over multiple frames and
 * reprojects history with motion vectors. Unlike TRAA, the input buffers
 * (beauty, depth, velocity) are expected to be rendered at a lower resolution
 * than the renderer's drawing buffer — typically by lowering the upstream
 * pass's resolution via {@link PassNode#setResolutionScale} — and the resolve
 * pass reconstructs an output-resolution image using a 9-tap Lanczos2
 * filter over the jittered input samples. The result
 * is an alternative to FSR2/3 that does anti-aliasing and upscaling in a
 * single pass.
 *
 * References:
 * - Karis, "High Quality Temporal Supersampling", SIGGRAPH 2014, {@link https://advances.realtimerendering.com/s2014/}
 * - Riley/Arcila, FidelityFX Super Resolution 2, GDC 2022, {@link https://gpuopen.com/download/GDC_FidelityFX_Super_Resolution_2_0.pdf}
 *
 * Note: MSAA must be disabled when TAAU is in use.
 *
 * @augments Node
 * @three_import import { taau } from 'three/addons/tsl/display/TAAUNode.js';
 */
// Changed for this project: the history of figures and of unbroken surfaces (paving, walls), which moves by a fraction of a pixel every frame, is read with
// a Catmull-Rom filter in nine bilinear taps (five of them matter), because plain bilinear reading blurs it a little more each time: while walking,
// the whole city went soft. At rest it is read as before.
const sampleSharp = ( tex, at, here ) => {

	const size = vec2( tex.size() ), p = at.mul( size ), c = p.sub( 0.5 ).floor().add( 0.5 ).toConst(), f = p.sub( c ).toConst();
	const w0 = f.mul( f.mul( f.mul( - 0.5 ).add( 1 ) ).sub( 0.5 ) ), w1 = f.mul( f ).mul( f.mul( 1.5 ).sub( 2.5 ) ).add( 1 ), w2 = f.mul( f.mul( f.mul( - 1.5 ).add( 2 ) ).add( 0.5 ) ), w3 = f.mul( f ).mul( f.mul( 0.5 ).sub( 0.5 ) );
	const w12 = w1.add( w2 ).toConst(), t0 = c.sub( 1 ).div( size ).toConst(), t12 = c.add( w2.div( w12 ) ).div( size ).toConst(), t3 = c.add( 2 ).div( size ).toConst(), a = w0.toConst(), b = w3.toConst();
	const tap = ( x, y ) => tex.sample( vec2( x, y ) ).rgb;
	const sum = tap( t12.x, t12.y ).mul( w12.x.mul( w12.y ) ).add( tap( t12.x, t0.y ).mul( w12.x.mul( a.y ) ) ).add( tap( t0.x, t12.y ).mul( a.x.mul( w12.y ) ) ).add( tap( t3.x, t12.y ).mul( b.x.mul( w12.y ) ) ).add( tap( t12.x, t3.y ).mul( w12.x.mul( b.y ) ) );
	const weight = w12.x.mul( w12.y ).add( w12.x.mul( a.y ) ).add( a.x.mul( w12.y ) ).add( b.x.mul( w12.y ) ).add( w12.x.mul( b.y ) );
	const moved = at.sub( here ).mul( size ).abs(), still = moved.x.max( moved.y ).lessThan( 0.02 );
	return vec4( still.select( tex.sample( at ).rgb, sum.div( weight ).max( 0 ) ), 1 );

};

class TAAUNode extends Node {

	static get type() {

		return 'TAAUNode';

	}

	/**
	 * Constructs a new TAAU node.
	 *
	 * @param {TextureNode} beautyNode - The texture node that represents the input of the effect.
	 * @param {TextureNode} depthNode - A node that represents the scene's depth.
	 * @param {TextureNode} velocityNode - A node that represents the scene's velocity.
	 * @param {Camera} camera - The camera the scene is rendered with.
	 */
	constructor( beautyNode, depthNode, velocityNode, camera ) {

		super( 'vec4' );

		/**
		 * This flag can be used for type testing.
		 *
		 * @type {boolean}
		 * @readonly
		 * @default true
		 */
		this.isTAAUNode = true;

		/**
		 * The `updateBeforeType` is set to `NodeUpdateType.FRAME` since the node renders
		 * its effect once per frame in `updateBefore()`.
		 *
		 * @type {string}
		 * @default 'frame'
		 */
		this.updateBeforeType = NodeUpdateType.FRAME;

		/**
		 * The texture node that represents the input of the effect.
		 *
		 * @type {TextureNode}
		 */
		this.beautyNode = beautyNode;

		/**
		 * A node that represents the scene's depth.
		 *
		 * @type {TextureNode}
		 */
		this.depthNode = depthNode;

		/**
		 * A node that represents the scene's velocity.
		 *
		 * @type {TextureNode}
		 */
		this.velocityNode = velocityNode;

		/**
		 * The camera the scene is rendered with.
		 *
		 * @type {Camera}
		 */
		this.camera = camera;

		/**
		 * Changed for this project: a texture whose alpha is below 0 where a figure is seen and below -0.9 where it walks (see `restlessOut`), or null.
		 * Where a figure has just left or arrived, the history belongs to something else. Depth alone does not tell, because
		 * the ground behind a person at 15 m is hardly farther away. Pictures without walking figures are the same with and without it.
		 */
		this.figureNode = null;

		/**
		 * When the difference between the current and previous depth goes above this threshold,
		 * the history is considered invalid.
		 *
		 * @type {number}
		 * @default 0.0005
		 */
		this.depthThreshold = 0.0005;

		/**
		 * The depth difference within the 3×3 neighborhood to consider a pixel as an edge.
		 *
		 * @type {number}
		 * @default 0.001
		 */
		this.edgeDepthDiff = 0.001;

		/**
		 * The history becomes invalid as the pixel length of the velocity approaches this value.
		 *
		 * @type {number}
		 * @default 128
		 */
		this.maxVelocityLength = 128;

		/**
		 * Baseline weight applied to the current frame in the resolve. Lower
		 * values produce smoother results with longer accumulation but slower
		 * convergence on disoccluded regions; the motion factor is added on
		 * top, so fast-moving pixels still respond quickly.
		 *
		 * @type {number}
		 * @default 0.025
		 */
		this.currentFrameWeight = 0.025;

		/**
		 * The jitter index selects the current camera offset value.
		 *
		 * @private
		 * @type {number}
		 * @default 0
		 */
		this._jitterIndex = 0;

		/**
		 * A uniform node holding the current jitter offset in input-pixel
		 * units. The shader needs this to know where each input sample was
		 * actually rendered when computing per-tap reconstruction weights.
		 *
		 * @private
		 * @type {UniformNode<vec2>}
		 */
		this._jitterOffset = uniform( new Vector2() );

		/**
		 * The render target that represents the history of frame data.
		 * Sized to the renderer's drawing buffer (the output resolution).
		 *
		 * @private
		 * @type {?RenderTarget}
		 */
		this._historyRenderTarget = new RenderTarget( 1, 1, { depthBuffer: false, type: HalfFloatType } );
		this._historyRenderTarget.texture.name = 'TAAU / History';

		/**
		 * The render target for the resolve. Sized to the renderer's drawing
		 * buffer (the output resolution).
		 *
		 * @private
		 * @type {?RenderTarget}
		 */
		this._resolveRenderTarget = new RenderTarget( 1, 1, { depthBuffer: false, type: HalfFloatType } );
		this._resolveRenderTarget.texture.name = 'TAAU / Resolve';

		/**
		 * Material used for the resolve step.
		 *
		 * @private
		 * @type {NodeMaterial}
		 */
		this._resolveMaterial = new NodeMaterial();
		this._resolveMaterial.name = 'TAAU.resolve';

		/**
		 * Material used to seed the history render target on resize. It
		 * performs a bilinear upscale of the current beauty buffer into the
		 * output-sized history target so that the first frames after a
		 * resize do not fade in from black.
		 *
		 * @private
		 * @type {NodeMaterial}
		 */
		this._seedMaterial = new NodeMaterial();
		this._seedMaterial.name = 'TAAU.seed';

		/**
		 * The result of the effect is represented as a separate texture node.
		 *
		 * @private
		 * @type {PassTextureNode}
		 */
		this._textureNode = passTexture( this, this._resolveRenderTarget.texture );

		/**
		 * Used to save the original/unjittered projection matrix.
		 *
		 * @private
		 * @type {Matrix4}
		 */
		this._originalProjectionMatrix = new Matrix4();

		/**
		 * Whether the jitter is currently applied to the camera.
		 *
		 * @private
		 * @type {boolean}
		 * @default false
		 */
		this._viewOffsetEnabled = false;

		/**
		 * A uniform node holding the camera's near and far.
		 *
		 * @private
		 * @type {UniformNode<vec2>}
		 */
		this._cameraNearFar = uniform( new Vector2() );
		this._cut = uniform( 0 ); // 1 in the first picture after a jump of the camera

		/**
		 * A texture node for the history.
		 *
		 * @private
		 * @type {TextureNode}
		 */
		this._historyTextureNode = texture( this._historyRenderTarget.texture );

		/**
		 * Maps the current frame to the previous one.
		 *
		 * @private
		 * @type {Reprojection}
		 */
		this._reprojection = new Reprojection( depthNode, velocityNode, camera );
		this._reprojection.previousDepthNode.value.name = 'TAAU / Previous Depth';

	}

	/**
	 * Returns the result of the effect as a texture node.
	 *
	 * @return {PassTextureNode} A texture node that represents the result of the effect.
	 */
	getTextureNode() {

		return this._textureNode;

	}

	/**
	 * Sets the output size of the effect (history and resolve targets). The
	 * previous-depth texture is sized independently in `updateBefore()` to
	 * track the scene's current depth texture.
	 *
	 * @param {number} outputWidth - The output width (drawing buffer width).
	 * @param {number} outputHeight - The output height (drawing buffer height).
	 */
	setSize( outputWidth, outputHeight ) {

		this._historyRenderTarget.setSize( outputWidth, outputHeight );
		this._resolveRenderTarget.setSize( outputWidth, outputHeight );

	}

	/**
	 * Applies the TAAU's current jitter to the projection matrix of the
	 * scene's camera. The jitter is shrunk to one *output* pixel (rather than one
	 * input pixel) so that the halton sequence gradually fills the output
	 * sub-pixel grid over multiple frames.
	 *
	 * @param {number} inputWidth - The width of the input buffers the camera renders into.
	 * @param {number} inputHeight - The height of the input buffers the camera renders into.
	 */
	setViewOffset( inputWidth, inputHeight ) {

		// save original/unjittered projection matrix for velocity pass

		this._originalProjectionMatrix.copy( this.camera.projectionMatrix );
		this._viewOffsetEnabled = true;

		velocity.setProjectionMatrix( this._originalProjectionMatrix );

		// The jitter range must span one output pixel (not one input pixel),
		// so we shrink the input-pixel-unit offset by the ratio of input to
		// output resolution.

		const haltonOffset = _haltonOffsets[ this._jitterIndex ];
		const jitterX = ( haltonOffset[ 0 ] - 0.5 );
		const jitterY = ( haltonOffset[ 1 ] - 0.5 );

		this._jitterOffset.value.set( jitterX, jitterY );

		this.camera.projectionMatrix.premultiply( _jitterMatrix.makeTranslation(

			- 2 * jitterX / inputWidth,
			2 * jitterY / inputHeight,
			0

		) );

		this.camera.projectionMatrixInverse.copy( this.camera.projectionMatrix ).invert();

	}

	/**
	 * Restores the original projection matrix of the scene's camera.
	 */
	clearViewOffset() {

		if ( this._viewOffsetEnabled === false ) return;

		this._viewOffsetEnabled = false;

		this.camera.projectionMatrix.copy( this._originalProjectionMatrix );
		this.camera.projectionMatrixInverse.copy( this._originalProjectionMatrix ).invert();

		velocity.setProjectionMatrix( null );

		// update jitter index

		this._jitterIndex ++;
		this._jitterIndex = this._jitterIndex % _haltonOffsets.length;

	}

	/**
	 * This method is used to render the effect once per frame.
	 *
	 * @param {NodeFrame} frame - The current node frame.
	 */
	updateBefore( frame ) {

		const { renderer } = frame;

		this._cameraNearFar.value.set( this.camera.near, this.camera.far );

		// Changed for this project: after a jump nothing of the old picture is of use
		const now = this.camera.matrixWorld.elements, old = this._seenFrom ??= now.slice();
		const turned = now[ 8 ] * old[ 8 ] + now[ 9 ] * old[ 9 ] + now[ 10 ] * old[ 10 ];
		this._cut.value = Math.hypot( now[ 12 ] - old[ 12 ], now[ 13 ] - old[ 13 ], now[ 14 ] - old[ 14 ] ) > 3 || turned < 0.8 ? 1 : 0;
		for ( let i = 0; i < 16; i ++ ) old[ i ] = now[ i ];

		// the output dimensions are derived from the renderer's drawing buffer

		const drawingBufferSize = renderer.getDrawingBufferSize( _size );
		const outputWidth = drawingBufferSize.width;
		const outputHeight = drawingBufferSize.height;

		//

		_rendererState = RendererUtils.resetRendererState( renderer, _rendererState );

		//

		const needsRestart =
			this._reprojection.needsHistoryReset() ||
			this._historyRenderTarget.width !== outputWidth ||
			this._historyRenderTarget.height !== outputHeight;

		this.setSize( outputWidth, outputHeight );

		// swap history and resolve

		const historyRenderTarget = this._historyRenderTarget;
		this._historyRenderTarget = this._resolveRenderTarget;
		this._resolveRenderTarget = historyRenderTarget;

		this._historyTextureNode.value = this._historyRenderTarget.texture;
		this._textureNode.value = this._resolveRenderTarget.texture;

		// every time the dimensions change we need fresh history data

		if ( needsRestart === true ) {

			// Seed the history with a bilinear upscale of the current beauty
			// buffer. Without this the first frames after a resize fade in
			// from black because the history target was cleared. The seed
			// material is a quad pass that samples beauty at output UVs, so
			// it produces an output-sized image regardless of the input size.

			renderer.setRenderTarget( this._historyRenderTarget );
			_quadMesh.material = this._seedMaterial;
			_quadMesh.name = 'TAAU / Seed';
			_quadMesh.render( renderer );
			renderer.setRenderTarget( null );

		}

		// resolve

		renderer.setRenderTarget( this._resolveRenderTarget );
		_quadMesh.material = this._resolveMaterial;
		_quadMesh.name = 'TAAU';
		_quadMesh.render( renderer );
		renderer.setRenderTarget( null );

		// store the depth and camera matrices for the next frame

		this._reprojection.update( renderer );

		// restore

		RendererUtils.restoreRendererState( renderer, _rendererState );

	}

	/**
	 * This method is used to setup the effect's render targets and TSL code.
	 *
	 * @param {NodeBuilder} builder - The current node builder.
	 * @return {PassTextureNode}
	 */
	setup( builder ) {

		this.depthNode.build( builder );
		this.velocityNode.build( builder );
		this.beautyNode.build( builder );

		if ( builder.renderPipeline && ! builder.context.renderPipelineState.viewOffsetOwner ) {

			builder.context.renderPipelineState.viewOffsetOwner = this;

			OnBeforeRenderPipeline( () => {

				const beautyRenderTarget = ( this.beautyNode.isRTTNode ) ? this.beautyNode.renderTarget : this.beautyNode.passNode.renderTarget;

				const inputWidth = beautyRenderTarget.texture.width;
				const inputHeight = beautyRenderTarget.texture.height;

				this.setViewOffset( inputWidth, inputHeight );

			} );

			OnAfterRenderPipeline( () => {

				this.clearViewOffset();

			} );

		}

		const historyNode = this._historyTextureNode;

		// --- TAAU resolve ---
		//
		// For each output pixel, we map its position into input-pixel space,
		// find the closest jittered input sample, and reconstruct the current
		// color as a weighted sum of the 3×3 neighborhood around that sample.
		// The same samples supply the moments for variance clipping and the
		// color bounds for deringing.

		const resolve = Fn( () => {

			const uvNode = uv();
			const inputSize = this.beautyNode.size(); // ivec2
			const inputSizeF = vec2( inputSize );

			// output pixel center in input-pixel coordinates

			const pIn = uvNode.mul( inputSizeF );

			// the input sample at integer texel (m, n) was rendered at world
			// position (m + 0.5 + jitter). Solving for the closest tap gives:

			const closestTapF = pIn.sub( vec2( 0.5 ).add( this._jitterOffset ) ).round();
			const closestTap = ivec2( closestTapF );

			// depth dilation around the closest input tap

			const currentDepth = sampleCurrentDepth( this.depthNode, closestTapF, this._cameraNearFar );
			const closestDepth = currentDepth.get( 'closestDepth' );
			const closestPositionTexel = currentDepth.get( 'closestPositionTexel' );
			const farthestDepth = currentDepth.get( 'farthestDepth' );

			// reproject using the velocity sampled at the dilated depth tap

			const historyUV = this._reprojection.getHistoryUV( uvNode, closestPositionTexel ).toConst();
			const previousDepth = this._reprojection.getPreviousDepth( historyUV, this._cameraNearFar );

			// history validity

			const isValidUV = historyUV.greaterThanEqual( 0 ).all().and( historyUV.lessThanEqual( 1 ).all() );
			const isEdge = farthestDepth.sub( closestDepth ).greaterThan( this.edgeDepthDiff );
			const isDisocclusion = closestDepth.sub( previousDepth ).greaterThan( this.depthThreshold );
			let hasValidHistory = isValidUV.and( isEdge.or( isDisocclusion.not() ) );

			// Changed for this project: the alpha of the history says how much has been gathered since the pixel was first seen
			// (1 = enough), negative on walking figures. Whatever is new begins at 0: see the weights below. Only walking figures begin anew,
			// the outline of a standing one would flicker, because the jitter shows now the figure and now what is behind it.
			const figure = this.figureNode ? this.figureNode.load( ivec2( closestPositionTexel ) ).a.toConst() : float( 0 ).toConst(), isAnyFigure = figure.lessThan( 0 ), isFigure = figure.lessThan( - 0.9 ).toConst();
			const mark = historyNode.load( ivec2( historyUV.mul( vec2( historyNode.size() ) ) ).clamp( ivec2( 0 ), ivec2( historyNode.size() ).sub( 1 ) ) ).a.toConst();
			hasValidHistory = hasValidHistory.and( mark.lessThan( 0 ).equal( isFigure ) ).and( this._cut.lessThan( 0.5 ) );
			const age = hasValidHistory.select( mark.abs(), float( 0 ) ).toConst();

			// 9-tap Lanczos2 reconstruction and moment accumulation.

			let centerColor, sampleMin, sampleMax;
			const sumColor = vec4( 0 ).toVar();
			const sumWeight = float( 0 ).toVar();
			const moment1 = vec4( 0 ).toVar();
			const moment2 = vec4( 0 ).toVar();

			// size the kernel in output pixels while the history is valid (FSR 2)

			const kernelScale = hasValidHistory.select( vec2( historyNode.size() ).div( inputSizeF ).min( 1.99 ), vec2( 1 ) ).toConst();

			const offsets = [
				[ 0, 0 ],
				[ - 1, - 1 ], [ 0, - 1 ], [ 1, - 1 ],
				[ - 1, 0 ], [ 1, 0 ],
				[ - 1, 1 ], [ 0, 1 ], [ 1, 1 ]
			];

			for ( const [ x, y ] of offsets ) {

				const tap = closestTap.add( ivec2( x, y ) );
				const tapCenter = vec2( tap ).add( vec2( 0.5 ).add( this._jitterOffset ) );
				const delta = pIn.sub( tapCenter ).mul( kernelScale );
				const d2 = delta.dot( delta );

				// FSR 2's Lanczos2ApproxSq, factored as (1 - d²) (1 - d² / 4)³.
				const taper = d2.mul( 0.25 ).oneMinus().max( 0 );
				const w = d2.oneMinus().mul( taper.pow2() ).mul( taper );

				// Use safeHalfFloat() to prevent NaN, negative and infinite values from propagating.
				// The tap keeps its position for the weight, the read is clamped to the image.
				const c = safeHalfFloat( this.beautyNode.load( tap.clamp( ivec2( 0 ), ivec2( inputSize ).sub( 1 ) ) ) );

				if ( x === 0 && y === 0 ) {

					centerColor = c;
					sampleMin = c;
					sampleMax = c;

				} else {

					sampleMin = sampleMin.min( c );
					sampleMax = sampleMax.max( c );

				}

				sumColor.addAssign( c.mul( w ) );
				sumWeight.addAssign( w );

				moment1.addAssign( c );
				moment2.addAssign( c.pow2() );

			}

			// Negative lobes can cancel the central lobe. Fall back to the closest
			// sample for motion blending and bound ringing by the local color range.

			const hasCoverage = sumWeight.greaterThan( 1e-5 );
			const filtered = sumColor.div( sumWeight.max( 1e-5 ) ).clamp( sampleMin, sampleMax );
			const currentColor = hasCoverage.select( filtered, centerColor );

			// variance clipping using the moments we just gathered

			const N = float( offsets.length );
			const mean = moment1.div( N );
			const motionFactor = uvNode.sub( historyUV ).mul( inputSizeF ).length().div( this.maxVelocityLength ).saturate();
			const varianceGamma = mix( 0.5, 1, motionFactor.oneMinus().pow2() );
			const variance = moment2.div( N ).sub( mean.pow2() ).max( 0 ).sqrt().mul( varianceGamma );
			const minColor = mean.sub( variance );
			const maxColor = mean.add( variance );

			let historyColor = safeHalfFloat( historyNode.sample( historyUV ) );
			// On every figure, also on a head that slowly turns, and wherever the surface goes on without a break. Not on leaves and railings, which would
			// shimmer when the camera moves: there the farthest of the nine neighbours lies well behind the nearest (near / distance = 1 - depth).
			const apart = closestDepth.oneMinus().div( farthestDepth.oneMinus().max( 1e-7 ) ).sub( 1 );
			const firm = isAnyFigure.select( float( 1 ), apart.smoothstep( 0.06, 0.25 ).oneMinus() ).toConst();
			const seen = historyColor.rgb.toVar();
			If( firm.greaterThan( 0.01 ), () => { seen.assign( mix( seen, safeHalfFloat( sampleSharp( historyNode, historyUV, uvNode ) ).rgb, firm ) ); } );
			historyColor = vec4( seen, 1 );
			const clippedHistoryColor = clipAABB( mean.clamp( minColor, maxColor ), historyColor, minColor, maxColor );

			// Current weight. Under TAAU a single input frame covers less of
			// the output grid, so the baseline current weight is lower than
			// in standard TRAA to give the accumulator more frames to fill
			// in sub-pixel detail. Motion still biases toward the current
			// frame to keep disoccluded and fast-moving pixels responsive.

			const currentLuma = luminance( currentColor.rgb );
			const meanLuma = luminance( mean.rgb ).toConst();
			const thinFeature = currentLuma.sub( meanLuma ).abs().div( meanLuma ).smoothstep( 0, 0.2 );

			// Gate the lock by a two-sided depth change check. The
			// existing `isDisocclusion` is one-sided (only fires when
			// the scene moves farther), but new geometry appearing
			// closer also makes the history stale.
			const isDepthChanged = closestDepth.sub( previousDepth ).abs().greaterThan( this.depthThreshold );
			const canLock = isValidUV.and( isDepthChanged.not() );
			// Changed for this project: only lock history that is plausible here. Otherwise a pixel keeps the glare of a sunlit
			// street for seconds after the camera has moved into a dark church.
			const historyLuma = luminance( historyColor.rgb );
			const plausible = historyLuma.lessThan( luminance( sampleMax.rgb ).mul( 1.5 ) ).and( historyLuma.greaterThan( luminance( sampleMin.rgb ).mul( 0.6 ) ) );
			const lock = canLock.and( plausible ).select( thinFeature, float( 0 ) );
			const lockedHistoryColor = mix( clippedHistoryColor, historyColor, lock );

			// Scale coverage by the pixel area ratio and reject nonpositive sums.

			const sampleWeight = hasCoverage.select( sumWeight.mul( kernelScale.x.mul( kernelScale.y ) ), 0 );

			const currentWeight = sampleWeight.mul( this.currentFrameWeight ).toVar();
			currentWeight.assign( hasValidHistory.select( currentWeight.add( motionFactor ).saturate(), 1 ) );
			// Changed for this project: the even average of all frames since the pixel was first seen, until there are enough of them
			// for the usual slow blend. Otherwise the noise of the first frame stays for seconds. Only where the picture stands still:
			// under a moving camera it would make leaves and railings shimmer.
			const moved = uvNode.sub( historyUV ).mul( inputSizeF ).length();
			const calm = isFigure.select( float( 1 ), moved.smoothstep( 0.02, 0.25 ).oneMinus() );
			currentWeight.assign( age.lessThan( 0.99 ).select( currentWeight.max( calm.div( age.mul( 32 ).add( 1 ) ) ), currentWeight ) );
			const older = age.add( 1 / 32 ).min( 1 );
			return vec4( flickerReduction( currentColor, lockedHistoryColor, currentWeight ).rgb, isFigure.select( older.negate(), older ) );

		} );

		// materials

		const sharedContext = context( builder.getSharedContext() );

		this._resolveMaterial.contextNode = sharedContext;
		this._resolveMaterial.fragmentNode = resolve();

		this._seedMaterial.contextNode = sharedContext;
		this._seedMaterial.fragmentNode = vec4( this.beautyNode.sample( uv() ).rgb, 0 );

		return this._textureNode;

	}

	/**
	 * Frees internal resources. This method should be called
	 * when the effect is no longer required.
	 */
	dispose() {

		super.dispose();

		this._historyRenderTarget.dispose();
		this._resolveRenderTarget.dispose();

		this._reprojection.dispose();

		this._resolveMaterial.dispose();
		this._seedMaterial.dispose();

	}

}

export default TAAUNode;

const _haltonOffsets = /*@__PURE__*/ haltonSequence( 2, 3, 32 );

/**
 * TSL function for creating a TAAU node for Temporal Anti-Aliasing Upscaling.
 *
 * @tsl
 * @function
 * @param {TextureNode} beautyNode - The texture node that represents the input of the effect.
 * @param {TextureNode} depthNode - A node that represents the scene's depth.
 * @param {TextureNode} velocityNode - A node that represents the scene's velocity.
 * @param {Camera} camera - The camera the scene is rendered with.
 * @returns {TAAUNode}
 */
export const taau = ( beautyNode, depthNode, velocityNode, camera ) => new TAAUNode( convertToTexture( beautyNode ), depthNode, velocityNode, camera );
