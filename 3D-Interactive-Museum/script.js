import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import nipplejs from 'nipplejs';

let scene, camera, renderer, controls;
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, moveSprint = false;
let flashlight, isFlashlightOn = false;
let clock = new THREE.Clock();
let velocity = new THREE.Vector3();
let direction = new THREE.Vector3();
let raycaster;
const objects = []; 

let isMobile = false;
const _moveVector = new THREE.Vector3();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
let touchLookActive = false;
let lastTouchX = 0;
let lastTouchY = 0;

const init = () => {
    isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 768;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0806);
    scene.fog = new THREE.Fog(0x0a0806, 15, 65);  

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(-20, 1.7, 20);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    controls = new PointerLockControls(camera, renderer.domElement);
    scene.add(controls.getObject());

    const overlay = document.getElementById('ui-overlay');
    overlay.addEventListener('click', enterApp);
    overlay.addEventListener('touchstart', enterApp);

    raycaster = new THREE.Raycaster();

    const ambientLight = new THREE.AmbientLight(0x403020, 0.6);
    scene.add(ambientLight);
    const hemiLight = new THREE.HemisphereLight(0xffeeb1, 0x080820, 0.7);
    scene.add(hemiLight);

    flashlight = new THREE.SpotLight(0xffffff, 0, 25, Math.PI / 6, 0.5);
    camera.add(flashlight);
    const flashlightTarget = new THREE.Object3D();
    flashlightTarget.position.set(0, 0, -1);
    camera.add(flashlightTarget);
    flashlight.target = flashlightTarget;

    createGallery();
    createExhibits();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    scene.environment = pmremGenerator.fromScene(scene).texture;

    window.addEventListener('resize', onResize);
    animate();
};

function enterApp(e) {
    console.log("DEBUG: enterApp triggered");
    if (isMobile) alert("DEBUG: Mobile Device Entry Detected");

    e.preventDefault();
    const overlay = document.getElementById('ui-overlay');
    overlay.classList.add('hidden');
    
    if (isMobile) {
        console.log("DEBUG: Activating mobile UI");
        document.getElementById('mobile-ui').style.display = 'block';
        initMobileControls();
        controls.isLocked = true; 
    } else {
        console.log("DEBUG: Locking Pointer for Desktop");
        controls.lock();
    }
}

function initMobileControls() {
    console.log("DEBUG: initMobileControls started");
    
    let joystickZone = document.getElementById('joystick-zone');
    if (!joystickZone) {
        joystickZone = document.createElement('div');
        joystickZone.id = 'joystick-zone';
        (document.getElementById('mobile-ui') || document.body).appendChild(joystickZone);
    }

    const manager = nipplejs.create({
        zone: joystickZone,
        mode: 'dynamic',
        color: 'rgba(255,204,136,0.8)',
        size: 100
    });
    
    manager.on('move', (evt, data) => {
        if (data.vector) {
            moveForward = data.vector.y > 0.2;
            moveBackward = data.vector.y < -0.2;
            moveLeft = data.vector.x < -0.1;
            moveRight = data.vector.x > 0.1;
        }
    });
    manager.on('end', () => {
        moveForward = moveBackward = moveLeft = moveRight = false;
    });

    document.getElementById('flashlight-btn').onclick = () => {
        isFlashlightOn = !isFlashlightOn;
        flashlight.intensity = isFlashlightOn ? 15 : 0;
    };

    document.getElementById('sprint-btn').onclick = () => {
        moveSprint = !moveSprint;
        document.getElementById('sprint-btn').classList.toggle('active', moveSprint);
    };

    console.log("DEBUG: Mobile event listeners attached");

    renderer.domElement.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            touchLookActive = true;
            lastTouchX = e.touches[0].clientX;
            lastTouchY = e.touches[0].clientY;
        }
    }, {passive: false});

    renderer.domElement.addEventListener('touchmove', (e) => {
        if (touchLookActive && e.touches.length === 1) {
            const deltaX = e.touches[0].clientX - lastTouchX;
            const deltaY = e.touches[0].clientY - lastTouchY;
            euler.setFromQuaternion(camera.quaternion);
            euler.y -= deltaX * 0.002;
            euler.x -= deltaY * 0.002;
            euler.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, euler.x));
            camera.quaternion.setFromEuler(euler);
            lastTouchX = e.touches[0].clientX;
            lastTouchY = e.touches[0].clientY;
        }
    }, {passive: false});
}

document.addEventListener('keydown', (event) => {
    switch (event.code) {
        case 'KeyW': moveForward = true; break;
        case 'KeyS': moveBackward = true; break;
        case 'KeyA': moveLeft = true; break;
        case 'KeyD': moveRight = true; break;
        case 'ShiftLeft': moveSprint = true; break;
        case 'KeyF': 
            isFlashlightOn = !isFlashlightOn;
            flashlight.intensity = isFlashlightOn ? 15 : 0;
            break;
    }
});

document.addEventListener('keyup', (event) => {
    switch (event.code) {
        case 'KeyW': moveForward = false; break;
        case 'KeyS': moveBackward = false; break;
        case 'KeyA': moveLeft = false; break;
        case 'KeyD': moveRight = false; break;
        case 'ShiftLeft': moveSprint = false; break;
    }
});

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    direction.z = Number(moveForward) - Number(moveBackward);
    direction.x = Number(moveRight) - Number(moveLeft);
    direction.normalize();

    const speed = moveSprint ? 0.25 : 0.12;

    if (moveForward || moveBackward) velocity.z -= direction.z * speed;
    if (moveLeft || moveRight) velocity.x -= direction.x * speed;
    velocity.multiplyScalar(0.85);

    const move = (distance, isForward) => {
        _moveVector.setFromMatrixColumn(camera.matrix, 0); 
        if (isForward) _moveVector.crossVectors(camera.up, _moveVector);
        controls.getObject().position.addScaledVector(_moveVector, distance);
    };

    const oldPosition = controls.getObject().position.clone();

    if (isMobile) move(-velocity.x * delta * 10, false);
    else controls.moveRight(-velocity.x * delta * 10);
    
    checkCollision(oldPosition);
    if (isMobile) move(-velocity.z * delta * 10, true);
    else controls.moveForward(-velocity.z * delta * 10);

    checkCollision(oldPosition);

    const pos = controls.getObject().position;
    if (pos.x > 24.5) pos.x = 24.5;
    if (pos.x < -24.5) pos.x = -24.5;
    if (pos.z > 24.5) pos.z = 24.5;
    if (pos.z < -24.5) pos.z = -24.5;

    renderer.render(scene, camera);
}

function checkCollision(oldPos) {
    const currentPos = controls.getObject().position;
    const dir = currentPos.clone().sub(oldPos);
    const distance = dir.length();
    if (distance > 0) {
        raycaster.set(oldPos, dir.normalize());
        raycaster.far = distance + 0.5;
        const intersects = raycaster.intersectObjects(objects);
        if (intersects.length > 0) {
            controls.getObject().position.copy(oldPos);
        }
    }
}

function createGallery() {
    const floorGeometry = new THREE.PlaneGeometry(50, 50);
    const floorMaterial = new THREE.MeshPhongMaterial({color: 0x444444, shininess: 10});
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    objects.push(floor);

    const wallMaterialMain = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 5 });
    const wallGeometry = new THREE.PlaneGeometry(50, 10);

    const walls = [];
    walls[0] = new THREE.Mesh(wallGeometry, wallMaterialMain);
    walls[0].position.z = -25;
    walls[0].position.y = 5;
    scene.add(walls[0]);
    objects.push(walls[0]);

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

    const ceiling = new THREE.Mesh(floorGeometry, wallMaterialMain);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 10;
    scene.add(ceiling);

    const doorGeo = new THREE.BoxGeometry(4, 7, 0.3);
    const doorMat = new THREE.MeshPhongMaterial({ color: 0x1a0f0a, shininess: 10 });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(-20, 3.5, 24.85);
    scene.add(door);
    objects.push(door);

    createBench(-13, 22, 0);
}

function createBench(x, z, rotationY) {
    const benchGroup = new THREE.Group();
    const whiteWoodMat = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 20 });
    const whiteLeatherMat = new THREE.MeshPhongMaterial({ color: 0xfafafa, shininess: 30 });

    const mainPlank = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 2.5), whiteWoodMat);
    mainPlank.position.y = 0.4;
    mainPlank.castShadow = true;
    mainPlank.receiveShadow = true;
    benchGroup.add(mainPlank);

    const leftSlabLeg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 2.5), whiteWoodMat);
    leftSlabLeg.position.set(-3.8, 0.2, 0);
    benchGroup.add(leftSlabLeg);

    const rightRecessedLeg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 1.8), whiteWoodMat);
    rightRecessedLeg.position.set(2.5, 0.2, 0);
    benchGroup.add(rightRecessedLeg);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 2.1), whiteLeatherMat);
    cushion.position.set(-1.2, 0.55, 0);
    cushion.castShadow = true;
    benchGroup.add(cushion);

    benchGroup.position.set(x, 0, z);
    benchGroup.rotation.y = rotationY;
    scene.add(benchGroup);
    objects.push(mainPlank);
}

function createExhibits() {
    const loadingManager = new THREE.LoadingManager();
    const textureLoader = new THREE.TextureLoader(loadingManager);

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
        const pedestalGeometry = new THREE.BoxGeometry(4, 0.5, 4);
        const pedestalMaterial = new THREE.MeshPhongMaterial({ color: 0x4a0000, shininess: 30 });
        const pedestal = new THREE.Mesh(pedestalGeometry, pedestalMaterial);
        pedestal.position.set(config.x, 0.25, config.z);
        pedestal.castShadow = true;
        pedestal.receiveShadow = true;
        scene.add(pedestal);
        objects.push(pedestal);

        let geometry;
        switch (config.type) {
            case 'sculpture_1':
                geometry = new THREE.IcosahedronGeometry(1.5, 1);
                break;
            case 'sculpture_2':
                geometry = new THREE.TorusKnotGeometry(1.2, 0.3, 200, 32, 3, 5);
                break;
            case 'sculpture_3':
                geometry = new THREE.BoxGeometry(1.2, 4, 1.2);
                break;
            case 'sculpture_4':
                geometry = new THREE.TetrahedronGeometry(1.8, 0);
                break;
            case 'sculpture_5':
                geometry = new THREE.OctahedronGeometry(1.5, 0);
                break;
            case 'sculpture_6':
                geometry = new THREE.SphereGeometry(1.5, 8, 8);
                break;
            case 'sculpture_7':
                geometry = new THREE.DodecahedronGeometry(1.5, 0);
                break;
            case 'sculpture_8':
                geometry = new THREE.CylinderGeometry(0.2, 1.5, 3.5, 4);
                break;
            case 'sculpture_9':
                geometry = new THREE.IcosahedronGeometry(1.5, 2);
                break;
        }

        const material = new THREE.MeshStandardMaterial({
            color: config.color,
            roughness: config.roughness,
            metalness: config.metalness
        });

        const exhibit = new THREE.Mesh(geometry, material);
        exhibit.position.set(config.x, 1.75, config.z);
        exhibit.castShadow = true;
        scene.add(exhibit);
        objects.push(exhibit);

        const spotLight = new THREE.SpotLight(0xffcc88, 45.0, 45, Math.PI / 6, 0.5);
        spotLight.position.set(config.x, 5, config.z);
        spotLight.target = exhibit;
        spotLight.castShadow = true;
        spotLight.shadow.mapSize.width = 2048;
        spotLight.shadow.mapSize.height = 2048;
        scene.add(spotLight);
    });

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
    const frameMat = new THREE.MeshPhongMaterial({ color: 0x332211, shininess: 20 });
    const artGeo = new THREE.PlaneGeometry(7.5, 4.5);

    artConfigs.forEach(art => {
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.set(...art.pos);
        frame.rotation.set(...art.rot);
        if(art.rot[1] === 0) frame.position.z -= 0.1;
        else if(art.rot[1] === Math.PI) frame.position.z += 0.1;
        else if(art.rot[1] > 0) frame.position.x -= 0.1;
        else frame.position.x += 0.1;
        scene.add(frame);

        const texture = textureLoader.load(art.url);
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        
        const material = new THREE.MeshPhongMaterial({ map: texture, shininess: 60 });
        const mesh = new THREE.Mesh(artGeo, material);
        mesh.position.set(...art.pos);
        if(art.rot[1] === 0) mesh.position.z += 0.01;
        else if(art.rot[1] === Math.PI) mesh.position.z -= 0.01;
        else if(art.rot[1] > 0) mesh.position.x += 0.01;
        else mesh.position.x -= 0.01;
        mesh.rotation.set(...art.rot);
        scene.add(mesh);

        const light = new THREE.SpotLight(0xffcc88, 30.0, 40, Math.PI / 4, 0.5);
        light.position.set(...art.lightPos);
        light.target = mesh;
        scene.add(light);
    });
}

init();
