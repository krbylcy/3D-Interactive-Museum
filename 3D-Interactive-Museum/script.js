import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// 3D Interactive Museum - Gallery Hall with Exhibits
// Uses Three.js with PointerLockControls for WASD + mouse navigation

// Core scene setup
let scene, camera, renderer, controls;
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, moveSprint = false;
let flashlight, isFlashlightOn = false;
let clock = new THREE.Clock();
let velocity = new THREE.Vector3();
let direction = new THREE.Vector3();
let raycaster;
const objects = []; // For collision detection

const init = () => {
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0b0a); // Deep warm charcoal
    scene.fog = new THREE.Fog(0x0d0b0a, 15, 60);  

    // Camera at human eye level
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(-20, 1.7, 20); // Start at the side/entrance corner

    // Renderer with shadows enabled
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    // PointerLockControls for WASD + mouse look
    controls = new PointerLockControls(camera, renderer.domElement);
    scene.add(controls.getObject());

    // UI overlay
    const overlay = document.getElementById('ui-overlay');
    overlay.addEventListener('click', () => controls.lock());

    controls.addEventListener('lock', () => overlay.classList.add('hidden'));
    controls.addEventListener('unlock', () => overlay.classList.remove('hidden'));

    // Keyboard events
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    // Raycaster for collision
    raycaster = new THREE.Raycaster();

    // Environment Map (Crucial for PBR Realism)
    const genCubeUrls = ( prefix, postfix ) => [
        prefix + 'px' + postfix, prefix + 'nx' + postfix,
        prefix + 'py' + postfix, prefix + 'ny' + postfix,
        prefix + 'pz' + postfix, prefix + 'nz' + postfix
    ];

    // Lighting: Ambient + SpotLights for dramatic effect
    const ambientLight = new THREE.AmbientLight(0xffcc88, 0.15); // Low, warm ambient for high drama
    scene.add(ambientLight);
    
    const hemiLight = new THREE.HemisphereLight(0xffeeb1, 0x080820, 0.2); // Warm sky, cool ground shadows
    scene.add(hemiLight);

    // Flashlight (attached to camera)
    flashlight = new THREE.SpotLight(0xffffff, 0, 25, Math.PI / 6, 0.5);
    camera.add(flashlight);
    const flashlightTarget = new THREE.Object3D();
    flashlightTarget.position.set(0, 0, -1);
    camera.add(flashlightTarget);
    flashlight.target = flashlightTarget;

    // Gallery room: Floor and walls with tiled/marble textures (procedural)
    createGallery();

    // Exhibits with MeshPhongMaterial (Phong shading: specular highlights, diffuse, ambient)
    createExhibits();

    // Setup Environment map for reflections - Capture the scene after content is added
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    scene.environment = pmremGenerator.fromScene(scene).texture;

    // Start render loop
    animate();
};

const createGallery = () => {
    // Floor: Large tiled texture, receives shadows
    const floorGeometry = new THREE.PlaneGeometry(50, 50);
    const floorMaterial = new THREE.MeshStandardMaterial({
        color: 0x444444, // Slightly dark grey concrete
        roughness: 0.8,  // Matte concrete finish
        metalness: 0.0
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    objects.push(floor);

    // Modern Wall Materials
    const wallMaterialMain = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }); // Clean White
    const wallMaterialAccent = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }); // Deep Charcoal Accent

    const wallGeometry = new THREE.PlaneGeometry(50, 10);

    // Four walls
    const walls = [];
    
    // Back Wall (Accent)
    walls[0] = new THREE.Mesh(wallGeometry, wallMaterialMain);
    walls[0].position.z = -25;
    walls[0].position.y = 5;
    scene.add(walls[0]);
    objects.push(walls[0]);

    // Front, Left, Right Walls (Main)
    walls[1] = new THREE.Mesh(wallGeometry, wallMaterialMain);
    walls[1].position.z = 25;
    walls[1].position.y = 5;
    walls[1].rotation.y = Math.PI;
    scene.add(walls[1]);
    objects.push(walls[1]);

    walls[2] = new THREE.Mesh(wallGeometry, wallMaterialMain);
    walls[2].rotation.y = Math.PI / 2;
    walls[2].position.x = -25;
    walls[2].position.y = 5;
    scene.add(walls[2]);
    objects.push(walls[2]);

    walls[3] = new THREE.Mesh(wallGeometry, wallMaterialMain);
    walls[3].rotation.y = -Math.PI / 2;
    walls[3].position.x = 25;
    walls[3].position.y = 5;
    scene.add(walls[3]);
    objects.push(walls[3]);

    // Ceiling
    const ceiling = new THREE.Mesh(floorGeometry, wallMaterialMain);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 10;
    scene.add(ceiling);

    // Entry Door
    const doorGeo = new THREE.BoxGeometry(4, 7, 0.3);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x1a0f0a, roughness: 0.9, metalness: 0.1 });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(-20, 3.5, 24.85); // Positioned at the starting corner
    scene.add(door);
    objects.push(door);

    // Add the Bench - Positioned to the side of the entrance door
    createBench(-13, 22, 0); 
};

const createBench = (x, z, rotationY) => {
    const benchGroup = new THREE.Group();

    // Materials
    const whiteWoodMat = new THREE.MeshStandardMaterial({ 
        color: 0xffffff, 
        roughness: 0.6, 
        metalness: 0.1 
    });
    const whiteLeatherMat = new THREE.MeshStandardMaterial({ 
        color: 0xfafafa, 
        roughness: 0.4, 
        metalness: 0.05 
    });

    // Lowered Asymmetrical Base
    const mainPlank = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 2.5), whiteWoodMat);
    mainPlank.position.y = 0.4;
    mainPlank.castShadow = true;
    mainPlank.receiveShadow = true;
    benchGroup.add(mainPlank);

    // Lowered Legs
    const leftSlabLeg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 2.5), whiteWoodMat);
    leftSlabLeg.position.set(-3.8, 0.2, 0);
    benchGroup.add(leftSlabLeg);

    const rightRecessedLeg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 1.8), whiteWoodMat);
    rightRecessedLeg.position.set(2.5, 0.2, 0);
    benchGroup.add(rightRecessedLeg);

    // Leather Inset Cushion (Asymmetrical placement)
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 2.1), whiteLeatherMat);
    cushion.position.set(-1.2, 0.55, 0);
    cushion.castShadow = true;
    benchGroup.add(cushion);

    benchGroup.position.set(x, 0, z);
    benchGroup.rotation.y = rotationY;
    scene.add(benchGroup);
    objects.push(mainPlank); // Collision for the bench
};

const createExhibits = () => {
    const loadingManager = new THREE.LoadingManager();
    loadingManager.onLoad = () => {
        console.log('All textures loaded');
    };
    
    // Robustness: Ensure the gallery opens even if an image fails to load
    loadingManager.onError = (url) => {
        console.error('Error loading texture:', url);
        loadingManager.onLoad(); 
    };

    const textureLoader = new THREE.TextureLoader(loadingManager);

    // Exhibit Configuration: x, z positions and types
    const configs = [
        { name: "Faceted Gold", x: 0, z: -12, type: 'sculpture_1', color: 0xffd700, roughness: 0.1, metalness: 1.0 },
        { name: "The Infinite Loop", x: 0, z: 0, type: 'sculpture_2', color: 0xeaeaea, roughness: 0.05, metalness: 1.0 },
        { name: "The Monolith", x: 0, z: 12, type: 'sculpture_3', color: 0x4169e1, roughness: 0.2, metalness: 0.8 },
        { name: "Obsidian Shard", x: -12, z: -12, type: 'sculpture_4', color: 0x111111, roughness: 0.0, metalness: 0.9 },
        { name: "Emerald Prism", x: -12, z: 0, type: 'sculpture_5', color: 0x50c878, roughness: 0.1, metalness: 0.3 },
        { name: "Ruby Core", x: -12, z: 12, type: 'sculpture_6', color: 0xe0115f, roughness: 0.1, metalness: 0.2 },
        { name: "Amethyst Star", x: 12, z: -12, type: 'sculpture_7', color: 0x9966cc, roughness: 0.2, metalness: 0.4 },
        { name: "Teal Spire", x: 12, z: 0, type: 'sculpture_8', color: 0x008080, roughness: 0.4, metalness: 0.1 },
        { name: "Silver Geoid", x: 12, z: 12, type: 'sculpture_9', color: 0xcccccc, roughness: 0.0, metalness: 1.0 }
    ];

    configs.forEach((config) => {
        // Pedestal: Rectangular base
        const pedestalGeometry = new THREE.BoxGeometry(4, 0.5, 4);
        const pedestalMaterial = new THREE.MeshStandardMaterial({ color: 0x4a0000, roughness: 0.5 });
        const pedestal = new THREE.Mesh(pedestalGeometry, pedestalMaterial);
        pedestal.position.set(config.x, 0.25, config.z);
        pedestal.castShadow = true;
        pedestal.receiveShadow = true;
        scene.add(pedestal);
        objects.push(pedestal);

        // Exhibit object
        let geometry;
        switch (config.type) {
            case 'sculpture_1':
                geometry = new THREE.IcosahedronGeometry(1.5, 1); // Faceted look
                break;
            case 'sculpture_2':
                geometry = new THREE.TorusKnotGeometry(1.2, 0.3, 200, 32, 3, 5); // More complex knot
                break;
            case 'sculpture_3':
                geometry = new THREE.BoxGeometry(1.2, 4, 1.2); // Tall abstract monolith
                break;
            case 'sculpture_4':
                geometry = new THREE.TetrahedronGeometry(1.8, 0);
                break;
            case 'sculpture_5':
                geometry = new THREE.OctahedronGeometry(1.5, 0);
                break;
            case 'sculpture_6':
                geometry = new THREE.SphereGeometry(1.5, 8, 8); // Low-poly sphere
                break;
            case 'sculpture_7':
                geometry = new THREE.DodecahedronGeometry(1.5, 0);
                break;
            case 'sculpture_8':
                geometry = new THREE.CylinderGeometry(0.2, 1.5, 3.5, 4); // Modern spire
                break;
            case 'sculpture_9':
                geometry = new THREE.IcosahedronGeometry(1.5, 2);
                break;
        }

        const material = new THREE.MeshStandardMaterial({
            color: config.color,
            roughness: config.roughness,
            metalness: config.metalness,
            envMapIntensity: 1.5 // Boost environment reflections for sculptures
        });

        const exhibit = new THREE.Mesh(geometry, material);
        exhibit.position.set(config.x, 1.75, config.z); // On top of pedestal
        exhibit.castShadow = true;
        scene.add(exhibit);
        objects.push(exhibit);

        // SpotLight above each exhibit for dramatic effect
        const spotLight = new THREE.SpotLight(0xffd1a1, 4.5, 25, Math.PI / 6, 0.5); // Warm incandescent glow
        spotLight.position.set(config.x, 5, config.z);
        spotLight.target = exhibit;
        spotLight.castShadow = true;
        spotLight.shadow.mapSize.width = 2048;
        spotLight.shadow.mapSize.height = 2048;
        scene.add(spotLight);
    });

    // Data-driven Wall Art configuration (DRY Refactor)
    const artConfigs = [
        {
            name: "Bauhaus Composition",
            url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop',
            pos: [0, 5, -24.69], rot: [0, 0, 0], lightPos: [0, 8, -18]
        },
        {
            name: "Prismatic Vector",
            url: 'https://images.unsplash.com/photo-1614850523296-d8c1af93d400?q=80&w=1000&auto=format&fit=crop',
            pos: [-24.69, 5, 0], rot: [0, Math.PI / 2, 0], lightPos: [-18, 8, 0]
        },
        {
            name: "Architectural Form",
            url: 'https://images.unsplash.com/photo-1633167606207-d840b5070fc2?q=80&w=1000&auto=format&fit=crop',
            pos: [24.69, 5, 0], rot: [0, -Math.PI / 2, 0], lightPos: [18, 8, 0]
        },
        {
            name: "Chromatic Flow",
            url: 'https://images.unsplash.com/photo-1557672172-298e090bd0f1?q=80&w=1000&auto=format&fit=crop',
            pos: [0, 5, 24.69], rot: [0, Math.PI, 0], lightPos: [0, 8, 18]
        }
    ];

    const frameGeo = new THREE.BoxGeometry(8, 5, 0.2);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x332211, roughness: 0.7, metalness: 0.2 });
    const artGeo = new THREE.PlaneGeometry(7.5, 4.5);

    artConfigs.forEach(art => {
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.set(...art.pos);
        frame.rotation.set(...art.rot);
        // Adjust frame depth based on rotation
        if(art.rot[1] === 0) frame.position.z -= 0.1;
        else if(art.rot[1] === Math.PI) frame.position.z += 0.1;
        else if(art.rot[1] > 0) frame.position.x -= 0.1;
        else frame.position.x += 0.1;
        scene.add(frame);

        const texture = textureLoader.load(art.url);
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        
        const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.2, metalness: 0.1 });
        const mesh = new THREE.Mesh(artGeo, material);
        mesh.position.set(...art.pos);

        // Add a tiny offset to the painting to prevent Z-fighting with the frame front face
        if(art.rot[1] === 0) mesh.position.z += 0.01;
        else if(art.rot[1] === Math.PI) mesh.position.z -= 0.01;
        else if(art.rot[1] > 0) mesh.position.x += 0.01;
        else mesh.position.x -= 0.01;

        mesh.rotation.set(...art.rot);
        scene.add(mesh);

        const light = new THREE.SpotLight(0xffd1a1, 2.0, 25, Math.PI / 4, 0.5); // Warmer, slightly stronger for art
        light.position.set(...art.lightPos);
        light.target = mesh;
        scene.add(light);
    });
};

const onKeyDown = (event) => {
    switch (event.code) {
        case 'KeyW': moveForward = true; break;
        case 'KeyS': moveBackward = true; break;
        case 'KeyA': moveLeft = true; break;
        case 'KeyD': moveRight = true; break;
        case 'ShiftLeft': moveSprint = true; break;
        case 'KeyF': 
            isFlashlightOn = !isFlashlightOn;
            flashlight.intensity = isFlashlightOn ? 8 : 0;
            break;
    }
};

const onKeyUp = (event) => {
    switch (event.code) {
        case 'KeyW': moveForward = false; break;
        case 'KeyS': moveBackward = false; break;
        case 'KeyA': moveLeft = false; break;
        case 'KeyD': moveRight = false; break;
        case 'ShiftLeft': moveSprint = false; break;
    }
};

const animate = () => {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    if (controls.isLocked) {
        // Movement with velocity damping
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize();

        const speed = moveSprint ? 0.25 : 0.12;

        if (moveForward || moveBackward) velocity.z -= direction.z * speed;
        if (moveLeft || moveRight) velocity.x -= direction.x * speed;

        velocity.multiplyScalar(0.85); // Increased damping for less "ice skating" feel

        // Axis-aligned collision check
        const oldPosition = controls.getObject().position.clone();
        
        // Try X move
        controls.moveRight(-velocity.x * delta * 10);
        checkCollision(oldPosition);
        
        // Try Z move
        controls.moveForward(-velocity.z * delta * 10);
        checkCollision(oldPosition);

        // Global Boundary check
        const pos = controls.getObject().position;
        if (pos.x > 24.5) pos.x = 24.5;
        if (pos.x < -24.5) pos.x = -24.5;
        if (pos.z > 24.5) pos.z = 24.5;
        if (pos.z < -24.5) pos.z = -24.5;
    }
    renderer.render(scene, camera);
};

const checkCollision = (oldPos) => {
    const currentPos = controls.getObject().position;
    const direction = currentPos.clone().sub(oldPos);
    const distance = direction.length();

    // Only check collision if we have actually moved to avoid NaN errors
    if (distance > 0) {
        raycaster.set(oldPos, direction.normalize());
        raycaster.far = distance + 0.5;
        const intersects = raycaster.intersectObjects(objects);
        if (intersects.length > 0) {
            controls.getObject().position.copy(oldPos);
        }
    }
};

// Handle resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

init();
