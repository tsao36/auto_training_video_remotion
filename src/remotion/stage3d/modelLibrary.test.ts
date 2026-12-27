import {BoxGeometry, Group, Mesh} from 'three';
import {expect, it} from 'vitest';
import {fitModel} from './modelLibrary';

// A 4 x 2 x 1 block whose origin is nowhere near its middle, like many downloaded models.
const block = () => {
  const mesh = new Mesh(new BoxGeometry(4, 2, 1));
  mesh.position.set(3, 5, -2);
  return new Group().add(mesh);
};

it('scales by the longest side and reports the height needed to rest on the floor', () => {
  const fitted = fitModel(block(), 2, [0, 0, 0], [0, 0, 0]);
  expect(fitted.scale).toBeCloseTo(0.5);
  expect(fitted.offset).toEqual([-1.5, -2.5, 1]);
  expect(fitted.restHeight).toBeCloseTo(0.5);
});

it('accounts for orientation and scene rotation when finding the lowest point', () => {
  expect(fitModel(block(), 2, [Math.PI / 2, 0, 0], [0, 0, 0]).restHeight).toBeCloseTo(0.25);
  expect(fitModel(block(), 2, [0, 0, 0], [0, 0, Math.PI / 2]).restHeight).toBeCloseTo(1);
});
